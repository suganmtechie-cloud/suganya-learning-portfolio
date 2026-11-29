import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';

const migrationDirectory = new URL('../supabase/migrations/', import.meta.url);
const migrationFiles = (await readdir(migrationDirectory))
  .filter((file) => file.endsWith('.sql'))
  .sort();
const migrationSources = await Promise.all(
  migrationFiles.map((file) => readFile(new URL(file, migrationDirectory), 'utf8')),
);
const allMigrations = migrationSources.join('\n');
const hardeningMigration = migrationSources.at(-1) ?? '';
const normalizedHardening = hardeningMigration.toLowerCase().replace(/\s+/g, ' ');

const expectedTables = [
  'course_enrollments',
  'learning_categories',
  'learning_modules',
  'learning_paths',
  'learner_progress',
  'lesson_progress',
  'lessons',
];

const expectedGrants = new Map([
  ['learning_paths', 'select, insert, update, delete'],
  ['learning_modules', 'select, insert, update, delete'],
  ['learner_progress', 'select, insert, update, delete'],
  ['learning_categories', 'select'],
  ['lessons', 'select, insert, update, delete'],
  ['course_enrollments', 'select, insert'],
  ['lesson_progress', 'select, insert, update, delete'],
]);

test('every Supabase public table has RLS enabled and explicit authenticated policies', () => {
  const createdTables = [...allMigrations.matchAll(
    /create table if not exists public\.([a-z_]+)\s*\(/gi,
  )].map((match) => match[1]);

  assert.deepEqual([...new Set(createdTables)].sort(), [...expectedTables].sort());

  for (const table of expectedTables) {
    assert.match(
      allMigrations,
      new RegExp('alter table public\\.' + table + ' enable row level security\\s*;', 'i'),
      table + ' must enable RLS',
    );
  }

  const policies = [...allMigrations.matchAll(
    /create policy\s+"[^"]+"\s+on public\.([a-z_]+)[\s\S]*?;/gi,
  )];
  const tablesWithPolicies = new Set(policies.map((match) => match[1]));
  assert.deepEqual([...tablesWithPolicies].sort(), [...expectedTables].sort());

  for (const [statement] of policies) {
    assert.match(statement, /\bto authenticated\b/i, 'Every policy must name its role');
  }
});

test('table grants remove broad defaults and allow only the operations required by policies', () => {
  const revoke = normalizedHardening.match(
    /revoke all privileges on table ([^;]+) from public, anon, authenticated;/,
  );
  assert.ok(revoke, 'The migration must revoke inherited and direct client grants');

  const revokedTables = revoke[1]
    .split(',')
    .map((table) => table.trim().replace(/^public\./, ''))
    .sort();
  assert.deepEqual(revokedTables, [...expectedTables].sort());

  const actualGrants = new Map(
    [...normalizedHardening.matchAll(
      /grant ([a-z, ]+) on table public\.([a-z_]+) to authenticated;/g,
    )].map((match) => [match[2], match[1].trim().replace(/\s+/g, ' ')]),
  );
  assert.deepEqual([...actualGrants.keys()].sort(), [...expectedTables].sort());

  for (const [table, privileges] of expectedGrants) {
    assert.equal(actualGrants.get(table), privileges, table + ' has an unexpected grant set');
  }
});

test('learner module progress requires ownership, enrollment and a published path for reads and writes', () => {
  const policy = hardeningMigration.match(
    /create policy "Enrolled learners manage progress for published modules"[\s\S]*?\);/i,
  )?.[0];

  assert.ok(policy, 'The hardened learner_progress policy must exist');
  assert.match(policy, /on public\.learner_progress for all to authenticated/i);
  assert.match(policy, /using\s*\(/i);
  assert.match(policy, /with check\s*\(/i);
  assert.equal((policy.match(/auth\.uid\(\)/gi) ?? []).length, 4);
  assert.equal((policy.match(/join public\.course_enrollments e/gi) ?? []).length, 2);
  assert.equal((policy.match(/p\.status = 'published'/gi) ?? []).length, 2);
  assert.equal((policy.match(/e\.learner_id = \(select auth\.uid\(\)\)/gi) ?? []).length, 2);
  assert.match(policy, /m\.id = learner_progress\.module_id/i);
  assert.match(hardeningMigration, /drop policy if exists "Learners manage only their own progress"/i);
});

test('enrollment lookup has an index matching the path and learner policy predicates', () => {
  assert.match(
    hardeningMigration,
    /create index if not exists course_enrollments_path_learner_idx\s+on public\.course_enrollments\s*\(\s*learning_path_id\s*,\s*learner_id\s*\)/i,
  );
});
