-- Add Module 02 upload slots for chapters 4–7.
-- Run in Supabase SQL Editor after supabase_student_platform.sql.
-- The new entries are ordinary course lessons, so the existing admin uploader,
-- lesson video authorization, and student curriculum keep using the same schema.

begin;

do $$
begin
  if not exists (
    select 1 from public.courses where id = 'recorded-bhakti-foundation'
  ) then
    raise exception '108 Harmonium Course is missing. Run supabase_student_platform.sql first.';
  end if;

  if not exists (
    select 1 from public.course_modules
    where id = 'module-2' and course_id = 'recorded-bhakti-foundation'
  ) then
    raise exception 'Module 02 is missing. Run supabase_student_platform.sql first.';
  end if;

  if exists (
    select 1 from public.lessons
    where course_id = 'recorded-bhakti-foundation'
      and lesson_number in ('2.4', '2.5', '2.6', '2.7')
      and id not in ('2.4', '2.5', '2.6', '2.7')
  ) then
    raise exception 'A Module 02 chapter number is already used by another lesson record.';
  end if;

  if exists (
    select 1 from public.lessons
    where id in ('2.4', '2.5', '2.6', '2.7')
      and (
        course_id <> 'recorded-bhakti-foundation'
        or module_id <> 'module-2'
        or lesson_number <> id
      )
  ) then
    raise exception 'A Module 02 lesson ID is already used by a different course or chapter.';
  end if;
end $$;

-- Keep the course in lesson order after inserting 2.4 through 2.7.
update public.lessons
set sort_order = case lesson_number
  when '3.1' then 12
  when '3.2' then 13
  when '3.3' then 14
  when '4.1' then 15
  when '4.2' then 16
  when '4.3' then 17
  when '4.4' then 18
  when '5.1' then 19
  when '5.2' then 20
  when '5.3' then 21
  else sort_order
end,
updated_at = timezone('utc', now())
where course_id = 'recorded-bhakti-foundation'
  and lesson_number in ('3.1', '3.2', '3.3', '4.1', '4.2', '4.3', '4.4', '5.1', '5.2', '5.3');

insert into public.lessons as current_lesson (
  id,
  course_id,
  module_id,
  lesson_number,
  title,
  description,
  lesson_type,
  content_markdown,
  practice_instructions,
  duration_seconds,
  is_preview,
  sort_order,
  is_published
)
values
  ('2.4', 'recorded-bhakti-foundation', 'module-2', '2.4', 'Chapter 4', 'Module 02 chapter video.', 'video', '', '', 0, false, 8, true),
  ('2.5', 'recorded-bhakti-foundation', 'module-2', '2.5', 'Chapter 5', 'Module 02 chapter video.', 'video', '', '', 0, false, 9, true),
  ('2.6', 'recorded-bhakti-foundation', 'module-2', '2.6', 'Chapter 6', 'Module 02 chapter video.', 'video', '', '', 0, false, 10, true),
  ('2.7', 'recorded-bhakti-foundation', 'module-2', '2.7', 'Chapter 7', 'Module 02 chapter video.', 'video', '', '', 0, false, 11, true)
on conflict (id) do update
set
  course_id = excluded.course_id,
  module_id = excluded.module_id,
  lesson_number = excluded.lesson_number,
  title = case
    when btrim(coalesce(current_lesson.title, '')) = '' then excluded.title
    else current_lesson.title
  end,
  description = case
    when btrim(coalesce(current_lesson.description, '')) = '' then excluded.description
    else current_lesson.description
  end,
  lesson_type = excluded.lesson_type,
  sort_order = excluded.sort_order,
  is_published = true,
  updated_at = timezone('utc', now());

update public.courses
set total_lessons = (
  select count(*)::integer
  from public.lessons
  where course_id = 'recorded-bhakti-foundation'
    and is_published = true
),
updated_at = timezone('utc', now())
where id = 'recorded-bhakti-foundation';

commit;
