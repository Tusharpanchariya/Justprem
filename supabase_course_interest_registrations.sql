-- Run once in Supabase Dashboard → SQL Editor.
-- Stores only interest registrations for the two temporarily unpublished courses.
create table if not exists public.course_interest_registrations (
  id uuid primary key default gen_random_uuid(),
  course_id text not null check (course_id in ('recorded-bhakti-foundation', '2-months-bhakti-foundation')),
  course_name text not null check (char_length(course_name) between 2 and 160),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null check (
    char_length(email) <= 254
    and email = lower(email)
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  phone text check (phone is null or char_length(phone) <= 25),
  created_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists course_interest_registrations_course_email_unique
  on public.course_interest_registrations (course_id, lower(email));

alter table public.course_interest_registrations enable row level security;
revoke all on public.course_interest_registrations from anon, authenticated;
grant insert on public.course_interest_registrations to anon, authenticated;

drop policy if exists "Public can register course interest" on public.course_interest_registrations;
create policy "Public can register course interest"
  on public.course_interest_registrations
  for insert
  to anon, authenticated
  with check (
    course_id in ('recorded-bhakti-foundation', '2-months-bhakti-foundation')
    and char_length(full_name) between 2 and 100
    and char_length(email) between 6 and 254
    and email = lower(email)
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and (phone is null or char_length(phone) <= 25)
  );

-- No public SELECT, UPDATE or DELETE policy: registration records stay private.
