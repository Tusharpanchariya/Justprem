-- JustPrem Student Authentication, Profiles, Roles, Storage & Course Enrollments
-- Run once in Supabase Dashboard -> SQL Editor. Non-destructive and idempotent.

-- ============================================================================
-- 1. PROFILES TABLE
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null,
  avatar_url text,
  phone text check (phone is null or char_length(phone) <= 30),
  country text check (country is null or char_length(country) <= 100),
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi', 'es', 'de', 'fr')),
  profile_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists profiles_email_lower_unique
  on public.profiles (lower(email));

alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;

drop policy if exists "Students can view own profile" on public.profiles;
create policy "Students can view own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Students can update own profile" on public.profiles;
create policy "Students can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Keep updated_at current and prevent client-side modification of id, email, or created_at
create or replace function public.handle_profile_before_update()
returns trigger
language plpgsql
as $$
begin
  if auth.role() <> 'service_role' then
    if new.id is distinct from old.id then
      raise exception 'Profile id cannot be modified';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Profile email is managed by authentication';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'Profile created_at cannot be modified';
    end if;
  end if;
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update
  before update on public.profiles
  for each row
  execute function public.handle_profile_before_update();

-- ============================================================================
-- 2. USER ROLES TABLE (Server-managed; users cannot self-assign admin)
-- ============================================================================
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'student')),
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, role)
);

alter table public.user_roles enable row level security;
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

drop policy if exists "Users can read own roles" on public.user_roles;
create policy "Users can read own roles"
  on public.user_roles
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Helper for RLS / server policies to check role cleanly without recursion
create or replace function public.has_role(p_user_id uuid, p_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = p_user_id and role = p_role
  );
$$;

revoke all on function public.has_role(uuid, text) from public, anon;
grant execute on function public.has_role(uuid, text) to authenticated, service_role;

-- ============================================================================
-- 3. COURSE ENROLLMENTS FOUNDATION TABLE
-- ============================================================================
create table if not exists public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null check (char_length(course_id) between 2 and 100),
  status text not null default 'active' check (status in ('pending', 'active', 'revoked')),
  payment_reference text,
  enrolled_at timestamptz not null default timezone('utc', now()),
  unique (user_id, course_id)
);

alter table public.course_enrollments enable row level security;
revoke all on public.course_enrollments from anon, authenticated;
grant select on public.course_enrollments to authenticated;
grant all on public.course_enrollments to service_role;

drop policy if exists "Students can view own enrollments" on public.course_enrollments;
create policy "Students can view own enrollments"
  on public.course_enrollments
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. AUTH TRIGGERS FOR AUTOMATIC PROFILE + STUDENT ROLE CREATION & SYNC
-- ============================================================================
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_avatar text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (id, full_name, email, avatar_url, profile_completed)
  values (
    new.id,
    left(v_name, 120),
    lower(coalesce(new.email, '')),
    v_avatar,
    false
  )
  on conflict (id) do update
  set
    email = lower(excluded.email),
    full_name = case
      when nullif(trim(public.profiles.full_name), '') is null then excluded.full_name
      else public.profiles.full_name
    end,
    avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

  insert into public.user_roles (user_id, role)
  values (new.id, 'student')
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();

create or replace function public.sync_auth_user_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles
    set email = lower(coalesce(new.email, '')),
        updated_at = timezone('utc', now())
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_email_updated on auth.users;
create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  execute function public.sync_auth_user_email();

-- Server-only helper to inspect auth account status without scanning auth.users
create or replace function public.get_auth_user_status_by_email(p_email text)
returns table (
  user_id uuid,
  email_confirmed boolean,
  has_password boolean,
  providers text[]
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    u.id as user_id,
    (u.email_confirmed_at is not null) as email_confirmed,
    (u.encrypted_password is not null and u.encrypted_password <> '') as has_password,
    coalesce(
      array_agg(distinct i.provider) filter (where i.provider is not null),
      array[]::text[]
    ) as providers
  from auth.users u
  left join auth.identities i on i.user_id = u.id
  where lower(u.email) = lower(trim(p_email))
  group by u.id, u.email_confirmed_at, u.encrypted_password
  limit 1;
$$;

revoke all on function public.get_auth_user_status_by_email(text) from public, anon, authenticated;
grant execute on function public.get_auth_user_status_by_email(text) to service_role;

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKET FOR STUDENT PROFILE IMAGES
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-images',
  'profile-images',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Students can upload own profile image" on storage.objects;
create policy "Students can upload own profile image"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Students can update own profile image" on storage.objects;
create policy "Students can update own profile image"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Students can delete own profile image" on storage.objects;
create policy "Students can delete own profile image"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'profile-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Public can read profile images" on storage.objects;
create policy "Public can read profile images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'profile-images');

