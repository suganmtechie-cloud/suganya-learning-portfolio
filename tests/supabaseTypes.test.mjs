import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const packageJson = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);
const generator = await readFile(
  new URL('../scripts/generate-supabase-types.mjs', import.meta.url),
  'utf8',
);
const documentation = await readFile(
  new URL('../docs/SUPABASE_TYPES.md', import.meta.url),
  'utf8',
);
const ciWorkflow = await readFile(
  new URL('../.github/workflows/ci.yml', import.meta.url),
  'utf8',
);
const databaseTypes = await readFile(
  new URL('../src/lib/database.types.ts', import.meta.url),
  'utf8',
);

test('Supabase type generation is pinned to the stable CLI and local public schema', () => {
  assert.equal(packageJson.scripts['db:types'], 'node scripts/generate-supabase-types.mjs');
  assert.equal(packageJson.scripts['db:types:check'], 'node scripts/generate-supabase-types.mjs --check');

  assert.match(generator, /supabase@3\.4\.0/);
  assert.match(generator, /process\.env\.CI === 'true'/);
  assert.match(generator, /Generated output preview/);
  assert.match(generator, /'--local'/);
  assert.match(generator, /'--schema',\s*'public'/);
  assert.match(generator, /export type Database\\s\*=/);
  assert.match(generator, /--check/);
  assert.doesNotMatch(generator, /--remote|SUPABASE_ACCESS_TOKEN|SUPABASE_DB_PASSWORD/);
});

test('the committed database types describe all seven migrated public tables', () => {
  assert.match(databaseTypes, /export type Database =/);
  assert.match(databaseTypes, /export type Tables</);
  assert.match(databaseTypes, /export type TablesInsert</);
  assert.match(databaseTypes, /export type TablesUpdate</);

  for (const table of [
    'course_enrollments',
    'learning_categories',
    'learning_modules',
    'learning_paths',
    'learner_progress',
    'lesson_progress',
    'lessons',
  ]) {
    assert.ok(databaseTypes.includes(`"${table}"`), `Missing generated table type for ${table}`);
  }
});

test('the type generator refuses incomplete schemas before writing', () => {
  for (const table of [
    'course_enrollments',
    'learning_categories',
    'learning_modules',
    'learning_paths',
    'learner_progress',
    'lesson_progress',
    'lessons',
  ]) {
    assert.ok(generator.includes(`'${table}'`), `Expected schema guard for ${table}`);
  }

  assert.match(generator, /missingTables\.length > 0/);
  assert.ok(generator.includes('"?${table}"?'), 'Expected support for quoted PostgreSQL identifiers');
  assert.match(generator, /src\/lib\/database\.types\.ts/);
});

test('type generation documentation keeps the hosted project and runtime backend separate', () => {
  assert.match(documentation, /local Supabase stack/i);
  assert.match(documentation, /Firebase.*active application backend/i);
  assert.match(documentation, /does not use .--remote./i);
  assert.match(documentation, /types.*do not enforce authorization/i);
});

test('the Supabase CI job generates and retains types from the migrated local schema', () => {
  assert.match(ciWorkflow, /supabase db reset/);
  assert.match(ciWorkflow, /supabase test db/);
  assert.match(ciWorkflow, /run: npm run db:types:check/);
  assert.doesNotMatch(ciWorkflow, /run: npm run db:types$/m);
  assert.match(ciWorkflow, /actions\/upload-artifact@v7\.0\.2/);
  assert.match(ciWorkflow, /name: supabase-database-types/);
  assert.match(ciWorkflow, /path: src\/lib\/database\.types\.ts/);
  assert.match(ciWorkflow, /retention-days: 7/);
  assert.doesNotMatch(ciWorkflow, /--remote|SUPABASE_ACCESS_TOKEN|SUPABASE_DB_PASSWORD/);
});
