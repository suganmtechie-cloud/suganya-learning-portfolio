# Supabase database and RLS tests

Reviewed: 30 November 2026

## Purpose

The repository now has a PostgreSQL-level pgTAP suite at `supabase/tests/rls_learning_data.test.sql`. It complements `tests/supabaseSecurity.test.mjs`: the Node test checks source-level migration contracts, while pgTAP executes the migrations and authorization queries against a real local PostgreSQL instance.

The suite creates deterministic, isolated fixture users and learning records inside one transaction. It rolls the transaction back at the end, so no test data is retained.

## Access rules covered

The 41 assertions cover:

- Anonymous table privileges are absent for all seven application tables.
- Authenticated table grants match the intended least-privilege matrix.
- A pathway owner can manage their own draft but cannot read or modify another owner's draft or its content.
- A pathway owner can see enrollments for their own pathway.
- An enrolled learner can read published pathways, modules and lessons.
- An enrolled learner can create, read and update their own module progress and create lesson progress.
- A non-enrolled learner cannot read, update or delete another learner's progress, cannot read enrolled-only lessons or enrollments, and cannot create progress.
- A learner can self-enroll in a published pathway and gain access to its lessons and progress records.
- A learner cannot enroll in a draft pathway.

## Run locally

Requirements:

- Docker Engine or Docker Desktop running.
- Supabase CLI **3.4.0** (stable; pinned in CI).

From the repository root:

```bash
npx supabase@3.4.0 start
npx supabase@3.4.0 db reset --local
npx supabase@3.4.0 test db --local
```

The reset command rebuilds the disposable local database from every committed migration. It deletes local database data not recreated by migrations or seed files, so do not run it against a database containing local work you need to keep.

## Continuous integration

The `supabase-database` job in `.github/workflows/ci.yml` installs the pinned stable CLI with `supabase/setup-cli@v3.2.0`, starts the local stack, resets the local database, and runs `supabase test db --local`.

The job does not link a hosted project, set a Supabase access token, or use `--remote`. It is safe to run on public pull requests and requires no Supabase secrets.

Supabase CLI v3 targets the local stack by default. The workflow still passes `--local` explicitly to make the target unambiguous. Never add a hosted `db push` to this test job.

## What this does not prove

- It does not inspect or modify the user's hosted Supabase project.
- It does not prove that the migrations have been applied to a hosted project.
- It does not test the browser application against Supabase; Firebase remains the active application backend.
- It does not replace a staging review of existing hosted grants, migration history, and service-role access before applying migrations.

## Official references

- [Supabase: Test Row Level Security policies with pgTAP](https://supabase.com/docs/guides/database/postgres/testing-row-level-security)
- [Supabase: Testing and linting](https://supabase.com/docs/guides/local-development/cli/testing-and-linting)
- [Supabase CLI v3 migration notes](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3)
- [Supabase CLI setup action releases](https://github.com/supabase/setup-cli/releases)
