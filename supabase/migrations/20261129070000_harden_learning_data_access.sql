-- Tighten table privileges independently from row-level security.
-- RLS controls rows; SQL grants control which operations a role may attempt.

revoke all privileges on table
  public.learning_paths,
  public.learning_modules,
  public.learner_progress,
  public.learning_categories,
  public.lessons,
  public.course_enrollments,
  public.lesson_progress
from anon, authenticated;

grant select, insert, update, delete on table public.learning_paths to authenticated;
grant select, insert, update, delete on table public.learning_modules to authenticated;
grant select, insert, update, delete on table public.learner_progress to authenticated;
grant select on table public.learning_categories to authenticated;
grant select, insert, update, delete on table public.lessons to authenticated;
grant select, insert on table public.course_enrollments to authenticated;
grant select, insert, update, delete on table public.lesson_progress to authenticated;

-- Support the enrollment lookup used by learner and instructor access checks.
create index if not exists course_enrollments_path_learner_idx
  on public.course_enrollments (learning_path_id, learner_id);

-- Legacy module progress previously checked only learner_id. Require an enrolled
-- learner and a published path for each operation, with explicit policy scope.
drop policy if exists "Learners manage only their own progress"
  on public.learner_progress;

create policy "Enrolled learners read progress for published modules"
on public.learner_progress for select to authenticated
using (
  learner_id = (select auth.uid())
  and exists (
    select 1
    from public.learning_modules m
    join public.learning_paths p on p.id = m.learning_path_id
    join public.course_enrollments e on e.learning_path_id = p.id
    where m.id = learner_progress.module_id
      and p.status = 'published'
      and e.learner_id = (select auth.uid())
  )
);

create policy "Enrolled learners create progress for published modules"
on public.learner_progress for insert to authenticated
with check (
  learner_id = (select auth.uid())
  and exists (
    select 1
    from public.learning_modules m
    join public.learning_paths p on p.id = m.learning_path_id
    join public.course_enrollments e on e.learning_path_id = p.id
    where m.id = learner_progress.module_id
      and p.status = 'published'
      and e.learner_id = (select auth.uid())
  )
);

create policy "Enrolled learners update progress for published modules"
on public.learner_progress for update to authenticated
using (
  learner_id = (select auth.uid())
  and exists (
    select 1
    from public.learning_modules m
    join public.learning_paths p on p.id = m.learning_path_id
    join public.course_enrollments e on e.learning_path_id = p.id
    where m.id = learner_progress.module_id
      and p.status = 'published'
      and e.learner_id = (select auth.uid())
  )
)
with check (
  learner_id = (select auth.uid())
  and exists (
    select 1
    from public.learning_modules m
    join public.learning_paths p on p.id = m.learning_path_id
    join public.course_enrollments e on e.learning_path_id = p.id
    where m.id = learner_progress.module_id
      and p.status = 'published'
      and e.learner_id = (select auth.uid())
  )
);

create policy "Enrolled learners delete progress for published modules"
on public.learner_progress for delete to authenticated
using (
  learner_id = (select auth.uid())
  and exists (
    select 1
    from public.learning_modules m
    join public.learning_paths p on p.id = m.learning_path_id
    join public.course_enrollments e on e.learning_path_id = p.id
    where m.id = learner_progress.module_id
      and p.status = 'published'
      and e.learner_id = (select auth.uid())
  )
);
