-- One-to-one lessons: the teacher's free times, the lessons, and the messages about them.
-- Run once, before NEXT_PUBLIC_LIVE_LESSONS is turned on. Only the server reads and writes these tables.
create table if not exists public.live_lesson_times (
  starts_at timestamptz primary key,
  created_at timestamptz not null default now()
);

create table if not exists public.live_lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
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
  -- One teacher: two lessons never overlap while they hold their time.
  constraint live_lessons_one_at_a_time exclude using gist (tstzrange(starts_at, ends_at) with &&)
    where (status in ('asked', 'offered', 'accepted', 'booked'))
);
create index if not exists live_lessons_by_student on public.live_lessons (user_id, starts_at desc);
create index if not exists live_lessons_by_order on public.live_lessons (order_id) where order_id is not null;

create table if not exists public.live_lesson_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  from_teacher boolean not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists live_lesson_messages_by_student on public.live_lesson_messages (user_id, id);

-- The teacher's own Zoom room, used for every lesson while Zoom does not make a new link by itself. One row.
create table if not exists public.live_lesson_room (
  only_one boolean primary key default true check (only_one),
  zoom_url text not null default '' check (zoom_url = '' or zoom_url ~ '^https://([a-z0-9-]+\.)*zoom\.us/')
);

alter table public.live_lesson_times enable row level security;
alter table public.live_lessons enable row level security;
alter table public.live_lesson_messages enable row level security;
alter table public.live_lesson_room enable row level security;
revoke all on public.live_lesson_times, public.live_lessons, public.live_lesson_messages, public.live_lesson_room from anon, authenticated;
grant all on public.live_lesson_times, public.live_lessons, public.live_lesson_messages, public.live_lesson_room to service_role;

-- A student asks for a free time. One at a time for each student, so nobody gets more included lessons than they have.
create or replace function public.ask_live_lesson(p_user_id uuid, p_starts_at timestamptz, p_minutes int, p_included int, p_note text, p_zone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_used int;
begin
  perform pg_advisory_xact_lock(hashtextextended('live-lesson:' || p_user_id::text, 0));
  if p_starts_at < now() + interval '12 hours' or not exists (select 1 from live_lesson_times where starts_at = p_starts_at) then
    raise exception 'not_free';
  end if;
  if (select count(*) from live_lessons where user_id = p_user_id and status in ('asked', 'offered', 'accepted')) >= 4 then
    raise exception 'too_many';
  end if;
  select count(*) into v_used from live_lessons where user_id = p_user_id and kind = 'included' and status in ('asked', 'offered', 'booked', 'moving');
  insert into live_lessons (user_id, starts_at, ends_at, kind, note, zone)
  values (p_user_id, p_starts_at, p_starts_at + make_interval(mins => p_minutes), case when v_used < p_included then 'included' else 'paid' end, left(coalesce(p_note, ''), 1000), left(p_zone, 60))
  returning id into v_id;
  return v_id;
exception when exclusion_violation then
  raise exception 'not_free';
end; $$;
revoke all on function public.ask_live_lesson(uuid, timestamptz, int, int, text, text) from public, anon, authenticated;
grant execute on function public.ask_live_lesson(uuid, timestamptz, int, int, text, text) to service_role;
