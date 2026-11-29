# Supabase database security review

Reviewed: 29 November 2026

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

The original migrations enable Row Level Security (RLS) on all seven tables, and their policies explicitly target the authenticated role. The new Node test checks those source contracts whenever the normal unit-test suite runs.

## Findings and changes

### 1. RLS and SQL grants are separate controls

RLS controls which rows a role may access. SQL table privileges control which operations a role may attempt. Supabase's current guidance says to review both; enabling RLS does not revoke existing table grants.

The new migration first revokes table privileges inherited through PUBLIC and any direct grants to anon and authenticated for these seven application tables. It then grants only the operations needed by the current policies. It does not change service_role grants or credentials. Keep service_role server-side because it bypasses RLS.

### 2. Legacy learner progress needed an enrollment boundary

The original learner_progress policy checked only that learner_id matched auth.uid(). That allowed a signed-in learner to create or change a progress row for a module without proving that the learner was enrolled in its course.

The new policy requires all of the following in both USING and WITH CHECK:

- learner_id matches the authenticated user;
- the module belongs to a learning path;
- the learning path is published;
- the same user has an enrollment in that path.

The migration also adds an index on course_enrollments (learning_path_id, learner_id) to support the policy's enrollment lookup.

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

All grants in this matrix are for authenticated. The migration removes table privileges from anon and PUBLIC. RLS policies remain responsible for row-level decisions after the table privilege check.

Instructor access to individual learner_progress records is intentionally not granted. If reporting requires it, add a separate, explicit instructor authorization model and test it rather than broadening learner access.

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
3. Review current grants and policies for the seven tables. Check whether any trusted server workflow relies on a PUBLIC or anon grant before removing it.
4. Back up or use a staging project first.
5. Apply only the reviewed pending migration with the Supabase CLI.
6. Verify grants in information_schema.role_table_grants and policies in pg_policies.
7. Run database-level tests as different authenticated users, including an enrolled learner, a non-enrolled learner, and an unauthenticated request.
8. Verify that an enrolled learner can manage their own progress in a published path, while a non-enrolled learner and a learner targeting a draft path are denied.

The repository's Node tests are static migration-contract checks. They do not parse SQL with PostgreSQL, connect to Supabase, prove the live grants, or replace database-level RLS tests.

## Official references

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase database testing with pgTAP: https://supabase.com/docs/guides/database/extensions/pgtap
- Supabase CLI migrations: https://supabase.com/docs/guides/cli/local-development
