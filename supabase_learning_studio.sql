-- The Learning Studio: lesson packages, recordings, homework with files, and a record of every lesson email.
-- Run once after supabase_live_lessons.sql and BEFORE the new store code goes live. It only adds, so the code of today keeps working, and it can run twice without harm.
begin;

-- A lesson of a teacher with auto_book is agreed at once when the student chooses a free time.
alter table public.live_teachers add column if not exists auto_book boolean not null default true;

alter table public.live_lessons
  add column if not exists record_ok boolean not null default false,
  add column if not exists completed_at timestamptz,
  add column if not exists feedback text not null default '' check (char_length(feedback) <= 4000),
  add column if not exists goal text not null default '' check (char_length(goal) <= 300),
  add column if not exists files uuid[] not null default '{}',
  add column if not exists reminded_hour_for timestamptz,
  -- The video itself stays with Zoom. Here is only the way to it.
  add column if not exists recording_state text not null default 'none' check (recording_state in ('none', 'processing', 'ready')),
  add column if not exists recording_url text,
  add column if not exists recording_pass text,
  add column if not exists recording_minutes int,
  add column if not exists recording_until timestamptz;
create index if not exists live_lessons_by_zoom on public.live_lessons (zoom_id) where zoom_id is not null;

-- credit: taken from a package, or from lessons the team gave.
alter table public.live_lessons drop constraint if exists live_lessons_kind_check;
alter table public.live_lessons add constraint live_lessons_kind_check check (kind in ('included', 'paid', 'credit'));

-- Every package that was bought and every lesson the team gave or took. Nothing is counted down here:
-- what is left is always worked out from the lessons themselves, so one lesson can never be taken off twice.
create table if not exists public.live_lesson_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lessons int not null check (lessons between -50 and 50 and lessons <> 0),
  source text not null check (source in ('package', 'given')),
  order_id uuid unique references public.checkout_orders(id),
  note text not null default '' check (char_length(note) <= 300),
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists live_lesson_credits_by_student on public.live_lesson_credits (user_id);

-- The homework library of each teacher. The files are in the private storage "lesson-homework".
create table if not exists public.live_lesson_files (
  id uuid primary key default gen_random_uuid(),
  teacher_id text not null references public.live_teachers(id),
  name text not null check (char_length(name) between 1 and 160),
  path text not null unique,
  type text not null,
  size bigint not null default 0,
  ready boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists live_lesson_files_by_teacher on public.live_lesson_files (teacher_id, created_at desc);

-- Each email about a lesson, so that a failed one is sent again and the team can see and repeat it.
create table if not exists public.live_lesson_emails (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid references public.live_lessons(id) on delete cascade,
  news text not null,
  to_email text not null,
  to_student boolean not null default false,
  subject text not null,
  message jsonb not null,
  state text not null default 'waiting' check (state in ('waiting', 'sent', 'failed')),
  tries int not null default 0,
  error text not null default '',
  -- After this moment the email says nothing useful any more, such as a reminder after the lesson.
  useful_until timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists live_lesson_emails_by_lesson on public.live_lesson_emails (lesson_id, created_at desc);
create index if not exists live_lesson_emails_open on public.live_lesson_emails (updated_at) where state <> 'sent';

alter table public.live_lesson_credits enable row level security;
alter table public.live_lesson_files enable row level security;
alter table public.live_lesson_emails enable row level security;
revoke all on public.live_lesson_credits, public.live_lesson_files, public.live_lesson_emails from anon, authenticated;
grant all on public.live_lesson_credits, public.live_lesson_files, public.live_lesson_emails to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-homework', 'lesson-homework', false, 26214400, array['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav'])
on conflict (id) do nothing;

-- Lessons of packages that are still free to use. Negative only after a refund.
create or replace function public.lesson_credits_left(p_user_id uuid)
returns int language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(lessons) from live_lesson_credits where user_id = p_user_id and refunded_at is null), 0)
    - (select count(*) from live_lessons where user_id = p_user_id and kind = 'credit' and status in ('asked', 'offered', 'booked', 'moving')))::int;
$$;

-- A student takes a free time. First the lessons of Level 2, then the ones of a package, and only then a lesson to pay.
create or replace function public.take_live_lesson(p_user_id uuid, p_teacher_id text, p_starts_at timestamptz, p_minutes int, p_included int, p_note text, p_zone text, p_record boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_used int;
begin
  perform pg_advisory_xact_lock(hashtextextended('live-lesson:' || p_user_id::text, 0));
  if p_starts_at < now() + interval '12 hours' or not exists (select 1 from live_lesson_times t join live_teachers p on p.id = t.teacher_id and p.active where t.teacher_id = p_teacher_id and t.starts_at = p_starts_at) then
    raise exception 'not_free';
  end if;
  if exists (select 1 from live_lessons where user_id = p_user_id and status in ('asked', 'offered', 'accepted', 'booked') and starts_at < p_starts_at + make_interval(mins => p_minutes) and ends_at > p_starts_at) then
    raise exception 'own_time';
  end if;
  if (select count(*) from live_lessons where user_id = p_user_id and status in ('asked', 'offered', 'accepted')) >= 4 then
    raise exception 'too_many';
  end if;
  select count(*) into v_used from live_lessons where user_id = p_user_id and kind = 'included' and status in ('asked', 'offered', 'booked', 'moving');
  insert into live_lessons (user_id, teacher_id, starts_at, ends_at, kind, note, zone, record_ok)
  values (p_user_id, p_teacher_id, p_starts_at, p_starts_at + make_interval(mins => p_minutes),
    case when v_used < p_included then 'included' when public.lesson_credits_left(p_user_id) > 0 then 'credit' else 'paid' end,
    left(coalesce(p_note, ''), 1000), left(p_zone, 60), coalesce(p_record, false))
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'not_free';
end; $$;

-- A student moves a booked lesson to another free time of the same teacher. It stays the same lesson, so nothing is counted twice.
create or replace function public.move_live_lesson(p_user_id uuid, p_id uuid, p_starts_at timestamptz, p_hours int)
returns void language plpgsql security definer set search_path = public as $$
declare
  v live_lessons;
begin
  perform pg_advisory_xact_lock(hashtextextended('live-lesson:' || p_user_id::text, 0));
  select * into v from live_lessons where id = p_id and user_id = p_user_id and status = 'booked' for update;
  if not found then raise exception 'changed'; end if;
  if v.starts_at < now() + make_interval(hours => p_hours) then raise exception 'too_late'; end if;
  if p_starts_at < now() + interval '12 hours' or not exists (select 1 from live_lesson_times t join live_teachers p on p.id = t.teacher_id and p.active where t.teacher_id = v.teacher_id and t.starts_at = p_starts_at) then
    raise exception 'not_free';
  end if;
  if exists (select 1 from live_lessons where user_id = p_user_id and id <> p_id and status in ('asked', 'offered', 'accepted', 'booked') and starts_at < p_starts_at + (v.ends_at - v.starts_at) and ends_at > p_starts_at) then
    raise exception 'own_time';
  end if;
  update live_lessons set starts_at = p_starts_at, ends_at = p_starts_at + (v.ends_at - v.starts_at), reminded_for = null, reminded_hour_for = null, updated_at = now() where id = p_id;
exception when exclusion_violation then
  raise exception 'not_free';
end; $$;

revoke all on function public.lesson_credits_left(uuid), public.take_live_lesson(uuid, text, timestamptz, int, int, text, text, boolean), public.move_live_lesson(uuid, uuid, timestamptz, int) from public, anon, authenticated;
grant execute on function public.lesson_credits_left(uuid), public.take_live_lesson(uuid, text, timestamptz, int, int, text, text, boolean), public.move_live_lesson(uuid, uuid, timestamptz, int) to service_role;
commit;
