begin;

create extension if not exists pgtap with schema extensions;

select plan(41);

-- Deterministic fixtures are rolled back with this test transaction.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'owner-one@test.local'),
  ('00000000-0000-4000-8000-000000000002', 'learner-one@test.local'),
  ('00000000-0000-4000-8000-000000000003', 'learner-two@test.local'),
  ('00000000-0000-4000-8000-000000000004', 'owner-two@test.local');

insert into public.learning_paths (id, owner_id, title, status) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Published pathway', 'published'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000001', 'Draft pathway', 'draft'),
  ('00000000-0000-4000-8000-000000000013', '00000000-0000-4000-8000-000000000004', 'Other owner draft', 'draft');

insert into public.learning_modules (id, learning_path_id, title, position) values
  ('00000000-0000-4000-8000-000000000021', '00000000-0000-4000-8000-000000000011', 'Published module', 0),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000012', 'Draft module', 0),
  ('00000000-0000-4000-8000-000000000023', '00000000-0000-4000-8000-000000000013', 'Other owner module', 0);

insert into public.lessons (id, module_id, title, position) values
  ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000021', 'Published lesson', 0),
  ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000022', 'Draft lesson', 0),
  ('00000000-0000-4000-8000-000000000033', '00000000-0000-4000-8000-000000000023', 'Other owner lesson', 0);

insert into public.course_enrollments (id, learner_id, learning_path_id) values
  ('00000000-0000-4000-8000-000000000041', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000011');

-- Table privileges and RLS are separate gates.
select ok(not has_table_privilege('anon', 'public.learning_paths', 'select'), 'anon cannot select learning paths');
select ok(not has_table_privilege('anon', 'public.learning_modules', 'select'), 'anon cannot select learning modules');
select ok(not has_table_privilege('anon', 'public.learner_progress', 'select'), 'anon cannot select learner progress');
select ok(not has_table_privilege('anon', 'public.learning_categories', 'select'), 'anon cannot select learning categories');
select ok(not has_table_privilege('anon', 'public.lessons', 'select'), 'anon cannot select lessons');
select ok(not has_table_privilege('anon', 'public.course_enrollments', 'select'), 'anon cannot select course enrollments');
select ok(not has_table_privilege('anon', 'public.lesson_progress', 'select'), 'anon cannot select lesson progress');
select ok(has_table_privilege('authenticated', 'public.learner_progress', 'insert'), 'authenticated learners can attempt progress inserts subject to RLS');
select ok(not has_table_privilege('authenticated', 'public.learning_categories', 'insert'), 'authenticated users cannot insert reference categories');
select ok(not has_table_privilege('authenticated', 'public.course_enrollments', 'update'), 'authenticated users cannot update enrollment rows');
select ok(not has_table_privilege('authenticated', 'public.course_enrollments', 'delete'), 'authenticated users cannot delete enrollment rows');

-- A path owner can see and manage their own drafts, but not another owner's draft.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';

select results_eq(
  $$select id from public.learning_paths order by id$$,
  ARRAY[
    '00000000-0000-4000-8000-000000000011'::uuid,
    '00000000-0000-4000-8000-000000000012'::uuid
  ],
  'path owner sees their published and draft pathways'
);
select is_empty(
  $$select id from public.learning_paths where id = '00000000-0000-4000-8000-000000000013'::uuid$$,
  'path owner cannot read another owners draft'
);
select results_eq(
  $$select id from public.lessons where id = '00000000-0000-4000-8000-000000000032'::uuid$$,
  ARRAY['00000000-0000-4000-8000-000000000032'::uuid],
  'path owner can read a lesson in their own draft'
);
select results_eq(
  $$select learner_id from public.course_enrollments where learning_path_id = '00000000-0000-4000-8000-000000000011'::uuid$$,
  ARRAY['00000000-0000-4000-8000-000000000002'::uuid],
  'path owner can read enrollments for their pathway'
);
select is_empty(
  $$update public.learning_paths set title = 'Unauthorized change' where id = '00000000-0000-4000-8000-000000000013'::uuid returning id$$,
  'path owner cannot update another owners draft'
);
select throws_ok(
  $$insert into public.learning_modules (learning_path_id, title, position) values ('00000000-0000-4000-8000-000000000013'::uuid, 'Unauthorized module', 1)$$,
  '42501',
  NULL,
  'path owner cannot create modules in another owners pathway'
);
select throws_ok(
  $$insert into public.lessons (module_id, title, position) values ('00000000-0000-4000-8000-000000000023'::uuid, 'Unauthorized lesson', 1)$$,
  '42501',
  NULL,
  'path owner cannot create lessons in another owners module'
);

-- An enrolled learner sees published course content and manages only their own progress.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';

select results_eq(
  $$select id from public.learning_paths order by id$$,
  ARRAY['00000000-0000-4000-8000-000000000011'::uuid],
  'learner sees only published pathways'
);
select results_eq(
  $$select id from public.learning_modules order by id$$,
  ARRAY['00000000-0000-4000-8000-000000000021'::uuid],
  'learner sees modules in published pathways'
);
select results_eq(
  $$select id from public.lessons where id = '00000000-0000-4000-8000-000000000031'::uuid$$,
  ARRAY['00000000-0000-4000-8000-000000000031'::uuid],
  'enrolled learner can read a lesson in a published pathway'
);
select results_eq(
  $$insert into public.learner_progress (id, learner_id, module_id, status)
    values ('00000000-0000-4000-8000-000000000051'::uuid, '00000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000021'::uuid, 'in_progress')
    returning status$$,
  ARRAY['in_progress']::text[],
  'enrolled learner can create module progress for a published pathway'
);
select results_eq(
  $$select id from public.learner_progress where id = '00000000-0000-4000-8000-000000000051'::uuid$$,
  ARRAY['00000000-0000-4000-8000-000000000051'::uuid],
  'enrolled learner can read their own module progress'
);
select results_eq(
  $$update public.learner_progress set status = 'completed', reflection = 'Applied the practice activity'
    where id = '00000000-0000-4000-8000-000000000051'::uuid returning status$$,
  ARRAY['completed']::text[],
  'enrolled learner can update their own module progress'
);
select results_eq(
  $$insert into public.lesson_progress (learner_id, lesson_id, status)
    values ('00000000-0000-4000-8000-000000000002'::uuid, '00000000-0000-4000-8000-000000000031'::uuid, 'in_progress')
    returning status$$,
  ARRAY['in_progress']::text[],
  'enrolled learner can record lesson progress'
);

-- A non-enrolled learner cannot see or change another learner's records.
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';

select is_empty(
  $$select id from public.learner_progress where id = '00000000-0000-4000-8000-000000000051'::uuid$$,
  'non-enrolled learner cannot read another learners module progress'
);
select is_empty(
  $$update public.learner_progress set reflection = 'Unauthorized' where id = '00000000-0000-4000-8000-000000000051'::uuid returning id$$,
  'non-enrolled learner cannot update another learners module progress'
);
select is_empty(
  $$delete from public.learner_progress where id = '00000000-0000-4000-8000-000000000051'::uuid returning id$$,
  'non-enrolled learner cannot delete another learners module progress'
);
select is_empty(
  $$select id from public.lessons where id = '00000000-0000-4000-8000-000000000031'::uuid$$,
  'non-enrolled learner cannot read lessons before enrollment'
);
select is_empty(
  $$select id from public.course_enrollments
    where learner_id = '00000000-0000-4000-8000-000000000002'::uuid
      and learning_path_id = '00000000-0000-4000-8000-000000000011'::uuid$$,
  'learner cannot read another learners enrollment'
);
select is_empty(
  $$select lesson_id from public.lesson_progress
    where learner_id = '00000000-0000-4000-8000-000000000002'::uuid
      and lesson_id = '00000000-0000-4000-8000-000000000031'::uuid$$,
  'learner cannot read another learners lesson progress'
);
select is_empty(
  $$update public.lesson_progress set status = 'completed'
    where learner_id = '00000000-0000-4000-8000-000000000002'::uuid
      and lesson_id = '00000000-0000-4000-8000-000000000031'::uuid returning lesson_id$$,
  'learner cannot update another learners lesson progress'
);
select is_empty(
  $$delete from public.lesson_progress
    where learner_id = '00000000-0000-4000-8000-000000000002'::uuid
      and lesson_id = '00000000-0000-4000-8000-000000000031'::uuid returning lesson_id$$,
  'learner cannot delete another learners lesson progress'
);
select throws_ok(
  $$insert into public.learner_progress (learner_id, module_id, status)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000021'::uuid, 'in_progress')$$,
  '42501',
  NULL,
  'non-enrolled learner cannot create module progress'
);
select throws_ok(
  $$insert into public.learner_progress (learner_id, module_id, status)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000022'::uuid, 'in_progress')$$,
  '42501',
  NULL,
  'learner cannot create progress for a draft pathway'
);
select throws_ok(
  $$insert into public.lesson_progress (learner_id, lesson_id, status)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000031'::uuid, 'in_progress')$$,
  '42501',
  NULL,
  'non-enrolled learner cannot create lesson progress'
);
select results_eq(
  $$insert into public.course_enrollments (learner_id, learning_path_id)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000011'::uuid)
    returning learning_path_id$$,
  ARRAY['00000000-0000-4000-8000-000000000011'::uuid],
  'learner can enroll themselves in a published pathway'
);
select results_eq(
  $$select id from public.lessons where id = '00000000-0000-4000-8000-000000000031'::uuid$$,
  ARRAY['00000000-0000-4000-8000-000000000031'::uuid],
  'newly enrolled learner can read published lessons'
);
select results_eq(
  $$insert into public.lesson_progress (learner_id, lesson_id, status)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000031'::uuid, 'in_progress')
    returning status$$,
  ARRAY['in_progress']::text[],
  'newly enrolled learner can record lesson progress'
);
select results_eq(
  $$insert into public.learner_progress (learner_id, module_id, status)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000021'::uuid, 'in_progress')
    returning status$$,
  ARRAY['in_progress']::text[],
  'newly enrolled learner can create module progress'
);
select throws_ok(
  $$insert into public.course_enrollments (learner_id, learning_path_id)
    values ('00000000-0000-4000-8000-000000000003'::uuid, '00000000-0000-4000-8000-000000000012'::uuid)$$,
  '42501',
  NULL,
  'learner cannot enroll in a draft pathway'
);

select * from finish();
rollback;
