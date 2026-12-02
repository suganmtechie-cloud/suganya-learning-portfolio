#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(repositoryRoot, 'src/lib/database.types.ts');
const checkOnly = process.argv.includes('--check');
const unknownArguments = process.argv.slice(2).filter((argument) => argument !== '--check');

if (unknownArguments.length > 0) {
  console.error('Usage: node scripts/generate-supabase-types.mjs [--check]');
  process.exitCode = 2;
} else {
  const useInstalledCli = process.env.CI === 'true';
  const executable = useInstalledCli
    ? 'supabase'
    : process.platform === 'win32'
      ? 'npx.cmd'
      : 'npx';
  const argumentsList = useInstalledCli
    ? ['gen', 'types', 'typescript', '--local', '--schema', 'public']
    : [
        '--yes',
        'supabase@3.4.0',
        'gen',
        'types',
        'typescript',
        '--local',
        '--schema',
        'public',
      ];
  const result = spawnSync(executable, argumentsList, {
    cwd: repositoryRoot,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) {
    console.error(`Could not start the Supabase CLI: ${result.error.message}`);
    process.exitCode = 1;
  } else if (result.status !== 0) {
    if (result.stderr) process.stderr.write(result.stderr);
    console.error('Type generation failed. Start the local Supabase stack and retry.');
    process.exitCode = result.status ?? 1;
  } else {
    const generated = result.stdout.replace(/\r\n/g, '\n').trimEnd() + '\n';
    const expectedTables = [
      'course_enrollments',
      'learning_categories',
      'learning_modules',
      'learning_paths',
      'learner_progress',
      'lesson_progress',
      'lessons',
    ];
    const missingTables = expectedTables.filter(
      (table) => !new RegExp(`\\b"?${table}"?:\\s*\\{`).test(generated),
    );

    if (!/export type Database\s*=/.test(generated) || missingTables.length > 0) {
      console.error('Generated output does not contain the expected public Learning Studio schema.');
      console.error(`Generated output length: ${generated.length} characters`);
      console.error(`Generated output preview:\n${generated.slice(0, 2500)}`);
      if (missingTables.length > 0) {
        console.error(`Missing tables: ${missingTables.join(', ')}`);
      }
      process.exitCode = 1;
    } else if (checkOnly) {
      try {
        const existing = (await readFile(outputPath, 'utf8')).replace(/\r\n/g, '\n');
        if (existing !== generated) {
          console.error('Database types are out of date. Run npm run db:types and review the generated file.');
          process.exitCode = 1;
        } else {
          console.log('Supabase TypeScript definitions match the local public schema.');
        }
      } catch (error) {
        if (error.code === 'ENOENT') {
          console.error('Database type file is missing. Run npm run db:types first.');
          process.exitCode = 1;
        } else {
          throw error;
        }
      }
    } else {
      await writeFile(outputPath, generated, 'utf8');
      console.log('Generated src/lib/database.types.ts from the local public schema.');
    }
  }
}
