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

test('table grants remove broad client defaults and allow only required operations', () => {
  const revoke = normalizedHardening.match(
    /revoke all privileges on table ([^;]+) from anon, authenticated;/,
  );
  assert.ok(revoke, 'The migration must revoke direct grants from both client roles');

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

test('learner progress has separate enrollment-scoped policies for each operation', () => {
  const policies = [...hardeningMigration.matchAll(
    /create policy\s+"[^"]+"\s+on public\.learner_progress[\s\S]*?;/gi,
  )].map((match) => match[0]);

  assert.equal(policies.length, 4, 'learner_progress must have four operation-specific policies');

  const expectedOperations = new Map([
    ['select', { using: true, check: false }],
    ['insert', { using: false, check: true }],
    ['update', { using: true, check: true }],
    ['delete', { using: true, check: false }],
  ]);

  for (const policy of policies) {
    const operation = policy.match(/\bfor\s+(select|insert|update|delete)\b/i)?.[1]?.toLowerCase();
    assert.ok(expectedOperations.has(operation), 'Unexpected learner_progress policy operation');
    const expected = expectedOperations.get(operation);

    assert.match(policy, /\bto authenticated\b/i);
    assert.equal(/\busing\s*\(/i.test(policy), expected.using, operation + ' USING clause mismatch');
    assert.equal(/\bwith check\s*\(/i.test(policy), expected.check, operation + ' WITH CHECK clause mismatch');
    assert.match(policy, /learner_id = \(select auth\.uid\(\)\)/i);
    assert.match(policy, /join public\.course_enrollments e/i);
    assert.match(policy, /p\.status = 'published'/i);
    assert.match(policy, /e\.learner_id = \(select auth\.uid\(\)\)/i);
    assert.match(policy, /m\.id = learner_progress\.module_id/i);
  }

  assert.deepEqual([...expectedOperations.keys()].sort(), policies
    .map((policy) => policy.match(/\bfor\s+(select|insert|update|delete)\b/i)[1].toLowerCase())
    .sort());

  assert.match(hardeningMigration, /drop policy if exists "Learners manage only their own progress"/i);
  assert.doesNotMatch(hardeningMigration, /on public\.learner_progress for all/i);
});

test('enrollment lookup has an index matching the path and learner policy predicates', () => {
  assert.match(
    hardeningMigration,
    /create index if not exists course_enrollments_path_learner_idx\s+on public\.course_enrollments\s*\(\s*learning_path_id\s*,\s*learner_id\s*\)/i,
  );
});
