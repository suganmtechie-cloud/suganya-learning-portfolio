# Supabase database security review

Reviewed: 30 November 2026

## Status and scope

This is a source-level review of the three existing SQL migrations and the follow-up hardening migration in this repository. No live Supabase project was connected during this review. The new migration is committed source code only; it has **not** been applied to a database.

The current schema contains seven tables:

- learning_paths
- learning_modules
- learner_progress
- learning_categories
- lessons
- course_enrollments
- lesson_progress

The original migrations enable Row Level Security (RLS) on all seven tables, and their policies explicitly target the authenticated role. The Node test checks those source contracts whenever the normal unit-test suite runs.

## Findings and changes

### 1. RLS and SQL grants are separate controls

RLS controls which rows a role may access. SQL table privileges control which operations a role may attempt. Supabase's current guidance says to review both; enabling RLS does not revoke existing table grants.

The new migration revokes table privileges from anon and authenticated for these seven application tables, then grants only the operations needed by the current policies. It does not issue grants or revokes directly to service_role; verify the target project's service_role privileges before applying. Keep service_role server-side because it bypasses RLS.

### 2. Legacy learner progress needed an enrollment boundary

The original learner_progress policy checked only that learner_id matched auth.uid(). That allowed a signed-in learner to create or change a progress row for a module without proving that the learner was enrolled in its course.

The new migration replaces that broad policy with separate SELECT, INSERT, UPDATE and DELETE policies. Each policy requires all of the following:

- learner_id matches the authenticated user;
- the module belongs to a learning path;
- the learning path is published;
- the same user has an enrollment in that path.

The UPDATE policy checks both the existing row and the resulting row. The migration also adds an index on course_enrollments (learning_path_id, learner_id) to support the policy's enrollment lookup.

### 3. Current table privilege matrix

| Table | SELECT | INSERT | UPDATE | DELETE | Intended boundary |
| --- | --- | --- | --- | --- | --- |
| learning_paths | Yes | Yes | Yes | Yes | Owners manage their paths; authenticated learners can read published paths |
| learning_modules | Yes | Yes | Yes | Yes | Owners manage modules; authenticated learners can read modules in published paths |
| learner_progress | Yes | Yes | Yes | Yes | Learners manage only their own progress for modules in published paths where they are enrolled |
| learning_categories | Yes | No | No | No | Authenticated read-only reference data |
| lessons | Yes | Yes | Yes | Yes | Path owners manage lessons; enrolled learners read lessons in published paths |
| course_enrollments | Yes | Yes | No | No | Learners read their enrollments, instructors read enrollments for their paths, and learners can enroll themselves in published paths |
| lesson_progress | Yes | Yes | Yes | Yes | Learners manage their own lesson progress subject to the existing enrollment policy |

All grants in this matrix are for authenticated. The migration removes table privileges from anon and authenticated. RLS policies remain responsible for row-level decisions after the table privilege check.

Instructor access to individual learner_progress records is intentionally not granted. If reporting requires it, add a separate, explicit instructor authorization model and test it rather than broadening learner access.

## Database-level tests

The local pgTAP suite at `supabase/tests/rls_learning_data.test.sql` exercises the migrations against PostgreSQL using owner, enrolled-learner and non-enrolled-learner roles. It covers the client-role privilege matrix, cross-user access, draft/published visibility, enrollment gates, and both module and lesson progress. The suite contains 41 assertions and rolls its fixture transaction back.

Run it with the local Supabase stack; see [Supabase database testing](SUPABASE_DATABASE_TESTING.md). The GitHub Actions job uses Supabase CLI 3.4.0 and never targets a hosted project.

The Node tests remain static migration-contract checks. They do not parse SQL with PostgreSQL or prove live hosted grants. Local pgTAP results do not prove that the hosted project has received these migrations.

## Migration order

Apply migrations in timestamp order only after confirming the target project and its migration history:

1. 20261117070000_initial_learning_schema.sql
2. 20261117080000_lms_course_features.sql
3. 20261119070000_learning_module_outcomes.sql
4. 20261129070000_harden_learning_data_access.sql

Do not infer that a migration has run because its SQL file exists in Git.

## Pre-deployment checklist

When the Supabase connector or CLI is available:

1. Confirm the Supabase project reference is the intended project.
2. Inspect the live migration history and schema diff; confirm which of the first three migrations are already applied.
3. Review current grants and policies for the seven tables. Check whether trusted server workflows rely on existing anon or authenticated grants before removing them.
4. Verify service_role has the direct table privileges required by trusted server workflows.
5. Back up or use a staging project first.
6. Apply only the reviewed pending migration with the Supabase CLI.
7. Verify grants in information_schema.role_table_grants and policies in pg_policies.
8. Run database-level tests as different authenticated users, including an enrolled learner, a non-enrolled learner, and an unauthenticated request.
9. Verify that an enrolled learner can manage their own progress in a published path, while a non-enrolled learner and a learner targeting a draft path are denied.

## Official references

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase database testing with pgTAP: https://supabase.com/docs/guides/database/postgres/testing-row-level-security
- Supabase CLI migrations: https://supabase.com/docs/guides/cli/local-development
