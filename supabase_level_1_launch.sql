-- ============================================================================
-- JUSTPREM – LEVEL 1 LAUNCH
-- Run once in Supabase Dashboard -> SQL Editor, before the new version goes live. Safe to run again.
-- Then run supabase_level_1_kirtans.sql.
-- It only adds or widens. No orders, enrolments or student data are removed.
-- ============================================================================
begin;

-- 1. Saved lessons: a student can mark a lesson, beside kirtans and the other favourites.
alter table public.student_favorites drop constraint if exists student_favorites_item_type_check;
alter table public.student_favorites
  add constraint student_favorites_item_type_check
  check (item_type in ('kirtan', 'chord', 'scale', 'progression', 'exercise', 'lesson'));

-- 2. Kirtan Guide: where each student moved a chord. The website reads and writes it on the server.
create table if not exists public.student_chord_positions (
  user_id uuid not null references auth.users(id) on delete cascade,
  kirtan_id text not null check (char_length(kirtan_id) between 1 and 120),
  positions jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, kirtan_id)
);
alter table public.student_chord_positions enable row level security;
revoke all on public.student_chord_positions from anon, authenticated;
grant all on public.student_chord_positions to service_role;

-- 3. The interest form also accepts the six-month course.
alter table public.course_interest_registrations drop constraint if exists course_interest_registrations_course_id_check;
alter table public.course_interest_registrations
  add constraint course_interest_registrations_course_id_check
  check (course_id in ('recorded-bhakti-foundation', '2-months-bhakti-foundation', '6-months-deep-immersion'));

drop policy if exists "Public can register course interest" on public.course_interest_registrations;
create policy "Public can register course interest"
  on public.course_interest_registrations
  for insert
  to anon, authenticated
  with check (
    course_id in ('recorded-bhakti-foundation', '2-months-bhakti-foundation', '6-months-deep-immersion')
    and char_length(full_name) between 2 and 100
    and char_length(email) between 6 and 254
    and email = lower(email)
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and (phone is null or char_length(phone) <= 25)
  );

-- 4. The study book is 37 MB, and the private PDF bucket allowed 25 MB.
update storage.buckets
set file_size_limit = greatest(coalesce(file_size_limit, 0), 52428800)
where id = 'course-materials';

-- 5. The new course name, and the practice notes that pointed to the hidden Practice Studio.
update public.courses
set title = 'Awakening'
where id = 'recorded-bhakti-foundation';

update public.lessons
set practice_instructions = replace(practice_instructions, 'inside Practice Studio', 'in the Kirtan Guide')
where course_id = 'recorded-bhakti-foundation' and practice_instructions like '%inside Practice Studio%';

update public.lessons
set practice_instructions = replace(practice_instructions, 'Sa key in Practice Studio', 'Sa key in the Kirtan Guide')
where course_id = 'recorded-bhakti-foundation' and practice_instructions like '%Sa key in Practice Studio%';

update public.lessons
set practice_instructions = replace(practice_instructions, 'Open Practice Studio -> Family Chords and trace', 'Trace')
where course_id = 'recorded-bhakti-foundation' and practice_instructions like '%Open Practice Studio -> Family Chords and trace%';

update public.lessons
set practice_instructions = replace(practice_instructions, 'your 108 Harmonium Course journey', 'your course journey')
where course_id = 'recorded-bhakti-foundation' and practice_instructions like '%108 Harmonium Course%';

commit;
