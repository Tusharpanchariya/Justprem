-- One-to-one lessons: the teachers, their free times, the lessons, and the messages about them.
-- Run once, before NEXT_PUBLIC_LIVE_LESSONS is turned on. Only the server reads and writes these tables.
create extension if not exists btree_gist with schema extensions;

-- The id of a teacher is the id of the person in the panel, so the panel sign-in says whose lessons to show.
-- The main teacher is the owner: their emails go to the team addresses, and Zoom may make their links by itself.
create table if not exists public.live_teachers (
  id text primary key check (char_length(id) between 1 and 80),
  name text not null check (char_length(name) between 1 and 80),
  teaches text not null default '' check (char_length(teaches) <= 80),
  email text not null default '' check (char_length(email) <= 200),
  -- The teacher's own Zoom room, used for every lesson while Zoom does not make a new link by itself.
  zoom_url text not null default '' check (zoom_url = '' or zoom_url ~ '^https://([a-z0-9-]+\.)*zoom\.us/'),
  is_main boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists live_teachers_one_main on public.live_teachers (is_main) where is_main;
insert into public.live_teachers (id, name, teaches, is_main) values ('main', 'Shoorasena Das', 'Harmonium and kirtan', true) on conflict do nothing;

create table if not exists public.live_lesson_times (
  teacher_id text not null references public.live_teachers(id),
  starts_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (teacher_id, starts_at)
);

create table if not exists public.live_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  teacher_id text not null references public.live_teachers(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  -- included: one of the lessons that belong to Level 2. paid: added by the student for a price.
  kind text not null check (kind in ('included', 'paid')),
  -- asked: waits for the teacher. offered: the teacher proposed another time. accepted: waits for the payment.
  -- moving: paid or included, and still without a new time. booked is also the state after the lesson.
  status text not null default 'asked' check (status in ('asked', 'offered', 'accepted', 'booked', 'moving', 'declined', 'cancelled')),
  note text not null default '' check (char_length(note) <= 1000),
  reply text not null default '' check (char_length(reply) <= 1000),
  zone text not null default 'Europe/Berlin' check (char_length(zone) <= 60),
  pay_until timestamptz,
  order_id uuid references public.checkout_orders(id),
  paid_at timestamptz,
  zoom_url text,
  zoom_id text,
  homework text[] not null default '{}',
  homework_done int[] not null default '{}',
  reminded_for timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Two lessons of one teacher never overlap while they hold their time.
  constraint live_lessons_one_at_a_time exclude using gist (teacher_id with =, tstzrange(starts_at, ends_at) with &&)
    where (status in ('asked', 'offered', 'accepted', 'booked'))
);
create index if not exists live_lessons_by_student on public.live_lessons (user_id, starts_at desc);
create index if not exists live_lessons_by_order on public.live_lessons (order_id) where order_id is not null;

create table if not exists public.live_lesson_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  teacher_id text not null references public.live_teachers(id),
  from_teacher boolean not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists live_lesson_messages_by_student on public.live_lesson_messages (user_id, id);

alter table public.live_lesson_times enable row level security;
alter table public.live_lessons enable row level security;
alter table public.live_lesson_messages enable row level security;
alter table public.live_teachers enable row level security;
revoke all on public.live_lesson_times, public.live_lessons, public.live_lesson_messages, public.live_teachers from anon, authenticated;
grant all on public.live_lesson_times, public.live_lessons, public.live_lesson_messages, public.live_teachers to service_role;

-- A student asks for a free time. One at a time for each student, so nobody gets more included lessons than they have.
create or replace function public.ask_live_lesson(p_user_id uuid, p_teacher_id text, p_starts_at timestamptz, p_minutes int, p_included int, p_note text, p_zone text)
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
  insert into live_lessons (user_id, teacher_id, starts_at, ends_at, kind, note, zone)
  values (p_user_id, p_teacher_id, p_starts_at, p_starts_at + make_interval(mins => p_minutes), case when v_used < p_included then 'included' else 'paid' end, left(coalesce(p_note, ''), 1000), left(p_zone, 60))
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'not_free';
end; $$;
revoke all on function public.ask_live_lesson(uuid, text, timestamptz, int, int, text, text) from public, anon, authenticated;
grant execute on function public.ask_live_lesson(uuid, text, timestamptz, int, int, text, text) to service_role;
