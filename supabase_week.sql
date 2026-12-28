-- The practice week and the secret word. Nothing shows to students until the week is switched on in admin Settings, or a word is added.
begin;

-- One row for each day a student practised. Only the server writes here.
create table if not exists public.student_practice_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, course_id, day)
);

create table if not exists public.course_secret_words (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on delete cascade,
  word text not null check (length(word) between 3 and 60),
  title text not null check (length(title) between 1 and 120),
  note text not null default '' check (length(note) <= 500),
  last_day date not null,
  is_open boolean not null default true,
  file_path text not null,
  file_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.student_secret_opens (
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.course_secret_words(id) on delete cascade,
  opened_at timestamptz not null default now(),
  primary key (user_id, word_id)
);

alter table public.student_practice_days enable row level security;
alter table public.course_secret_words enable row level security;
alter table public.student_secret_opens enable row level security;
revoke all on public.student_practice_days, public.course_secret_words, public.student_secret_opens from anon, authenticated;
grant all on public.student_practice_days, public.course_secret_words, public.student_secret_opens to service_role;

alter table public.student_loves drop constraint if exists student_loves_kind_check;
alter table public.student_loves add constraint student_loves_kind_check check (kind in ('lesson', 'module', 'kirtan', 'week'));

-- Keeps the day, and gives the loves of that week once, when enough days are there.
create or replace function public.mark_practice_day(p_user_id uuid, p_course_id text, p_day date)
returns void language plpgsql security invoker set search_path = public as $$
declare
  settings jsonb;
  monday date := date_trunc('week', p_day)::date;
begin
  if p_day not between current_date - 1 and current_date + 1 then raise exception 'Not today'; end if;
  insert into student_practice_days (user_id, course_id, day) values (p_user_id, p_course_id, p_day) on conflict do nothing;
  select value->'courses'->p_course_id into settings from academy_settings where key = 'academy';
  if coalesce((settings->>'weekOn')::boolean, false)
    and (select count(*) from student_practice_days where user_id = p_user_id and course_id = p_course_id and day between monday and monday + 6)
      >= coalesce((settings->>'weekDays')::integer, 5)
    and not exists (select from student_certificates where user_id = p_user_id and course_id = p_course_id)
  then
    insert into student_loves (user_id, course_id, kind, ref, loves)
      values (p_user_id, p_course_id, 'week', to_char(monday, 'IYYY-"W"IW'), coalesce((settings->>'lovesPerWeek')::integer, 10))
      on conflict do nothing;
  end if;
end $$;
revoke all on function public.mark_practice_day(uuid, text, date) from public, anon, authenticated;
grant execute on function public.mark_practice_day(uuid, text, date) to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('course-extras', 'course-extras', false, 262144000)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

commit;
notify pgrst, 'reload schema';
