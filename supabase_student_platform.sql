-- ============================================================================
-- JUSTPREM – 108 HARMONIUM COURSE: STUDENT PLATFORM, PRACTICE STUDIO,
-- QUIZZES, RESOURCES, PROGRESS & TWO-DEVICE SESSION REGISTRY
-- Safe, additive, idempotent migration. Preserves all existing tables & data.
-- Run once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- ============================================================================
-- 1. COURSES, MODULES & LESSONS
-- ============================================================================
create table if not exists public.courses (
  id text primary key,
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  thumbnail_url text,
  price_eur integer not null default 108,
  total_modules integer not null default 5,
  total_lessons integer not null default 17,
  is_published boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.course_modules (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  module_number text not null,
  title text not null,
  subtitle text not null default '',
  purpose text not null default '',
  key_principles jsonb not null default '[]'::jsonb,
  sort_order integer not null,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_course_modules_course_sort
  on public.course_modules (course_id, sort_order);

create table if not exists public.lessons (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  module_id text not null references public.course_modules(id) on delete cascade,
  lesson_number text not null,
  title text not null,
  description text not null default '',
  lesson_type text not null check (lesson_type in ('video', 'theory', 'practice', 'kirtan')),
  content_markdown text not null default '',
  practice_instructions text not null default '',
  duration_seconds integer not null default 0,
  bunny_library_id text,
  bunny_video_id text,
  preview_video_url text,
  is_preview boolean not null default false,
  screenshot_policy text not null default 'disabled' check (screenshot_policy in ('disabled', 'one_per_lesson', 'unlimited')),
  sort_order integer not null,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lessons_course_module_sort
  on public.lessons (course_id, module_id, sort_order);

-- ============================================================================
-- 2. ENROLLMENT HELPER (Server & RLS)
-- ============================================================================
create or replace function public.has_active_enrollment(p_user_id uuid, p_course_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.course_enrollments
    where user_id = p_user_id
      and course_id = p_course_id
      and status = 'active'
  );
$$;

revoke all on function public.has_active_enrollment(uuid, text) from public, anon;
grant execute on function public.has_active_enrollment(uuid, text) to authenticated, service_role;

-- ============================================================================
-- 3. LESSON PROGRESS
-- ============================================================================
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  course_id text not null references public.courses(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  watch_seconds integer not null default 0 check (watch_seconds >= 0),
  last_position_seconds integer not null default 0 check (last_position_seconds >= 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  last_accessed_at timestamptz not null default timezone('utc', now()),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, lesson_id)
);

create index if not exists idx_lesson_progress_user_course
  on public.lesson_progress (user_id, course_id, last_accessed_at desc);

-- ============================================================================
-- 4. COURSE (MODULE-LEVEL) & LESSON RESOURCES (METADATA ONLY)
-- ============================================================================
create table if not exists public.course_resources (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on delete cascade,
  module_id text not null references public.course_modules(id) on delete cascade,
  title text not null,
  resource_kind text not null default 'study_guide' check (resource_kind in ('study_guide', 'workbook', 'reading', 'sheet')),
  file_name text not null,
  storage_bucket text not null default 'course-resources',
  storage_path text not null,
  file_size_bytes bigint not null default 0,
  mime_type text not null default 'application/pdf',
  sort_order integer not null default 1,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_course_resources_module
  on public.course_resources (course_id, module_id, sort_order);

create table if not exists public.lesson_resources (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  title text not null,
  resource_kind text not null default 'notes' check (resource_kind in ('notes', 'practice_sheet', 'exercise', 'attachment')),
  file_name text not null,
  storage_bucket text not null default 'course-resources',
  storage_path text not null,
  file_size_bytes bigint not null default 0,
  mime_type text not null default 'application/pdf',
  sort_order integer not null default 1,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lesson_resources_lesson
  on public.lesson_resources (course_id, lesson_id, sort_order);

create table if not exists public.resource_download_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  resource_scope text not null check (resource_scope in ('module', 'lesson', 'kirtan')),
  resource_id text not null,
  downloaded_at timestamptz not null default timezone('utc', now())
);

-- ============================================================================
-- 5. QUIZZES, QUESTIONS & ATTEMPTS (Answers stored securely; never pre-leaked)
-- ============================================================================
create table if not exists public.quizzes (
  id text primary key,
  course_id text not null references public.courses(id) on delete cascade,
  module_id text references public.course_modules(id) on delete cascade,
  lesson_id text references public.lessons(id) on delete cascade,
  scope text not null check (scope in ('lesson', 'module', 'studio')),
  title text not null,
  description text not null default '',
  passing_score integer not null default 70 check (passing_score between 1 and 100),
  allow_retake boolean not null default true,
  is_required boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  quiz_id text not null references public.quizzes(id) on delete cascade,
  question_type text not null check (question_type in ('multiple_choice', 'multiple_select', 'true_false')),
  prompt text not null,
  options jsonb not null,
  correct_options jsonb not null,
  explanation text not null default '',
  sort_order integer not null default 1
);

create index if not exists idx_quiz_questions_quiz
  on public.quiz_questions (quiz_id, sort_order);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quiz_id text not null references public.quizzes(id) on delete cascade,
  answers jsonb not null,
  score_percent integer not null check (score_percent between 0 and 100),
  correct_count integer not null default 0,
  total_questions integer not null default 0,
  passed boolean not null default false,
  feedback jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_quiz_attempts_user_quiz
  on public.quiz_attempts (user_id, quiz_id, submitted_at desc);

-- ============================================================================
-- 6. TWO-DEVICE SESSION REGISTRY (Atomic Max 2 Active Devices)
-- ============================================================================
create table if not exists public.user_device_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_identifier text not null,
  device_name text not null default 'Web Browser',
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet', 'unknown')),
  browser text not null default 'Unknown',
  operating_system text not null default 'Unknown',
  ip_prefix text,
  country_hint text,
  user_agent_hash text not null,
  last_active_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  revoked_at timestamptz,
  status text not null default 'active' check (status in ('active', 'revoked', 'expired')),
  unique (user_id, session_identifier)
);

create index if not exists idx_user_device_sessions_active
  on public.user_device_sessions (user_id, status, last_active_at desc);

create or replace function public.register_or_validate_device_session(
  p_user_id uuid,
  p_session_identifier text,
  p_device_name text,
  p_device_type text,
  p_browser text,
  p_operating_system text,
  p_ip_prefix text,
  p_country_hint text,
  p_user_agent_hash text,
  p_idle_expiry_days integer default 30
)
returns table (
  allowed boolean,
  reason text,
  session_id uuid,
  active_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.user_device_sessions%rowtype;
  v_active_count integer;
  v_new_id uuid;
begin
  -- Per-user transaction advisory lock prevents concurrent 3rd-device race conditions
  perform pg_advisory_xact_lock(hashtext('device_limit:' || p_user_id::text));

  -- Mark abandoned sessions idle longer than p_idle_expiry_days as expired
  update public.user_device_sessions
  set status = 'expired'
  where user_id = p_user_id
    and status = 'active'
    and last_active_at < timezone('utc', now()) - make_interval(days => greatest(p_idle_expiry_days, 1));

  select *
  into v_existing
  from public.user_device_sessions
  where user_id = p_user_id
    and session_identifier = p_session_identifier
  limit 1;

  if found then
    if v_existing.status = 'active' then
      update public.user_device_sessions
      set
        last_active_at = timezone('utc', now()),
        device_name = coalesce(nullif(trim(p_device_name), ''), device_name),
        browser = coalesce(nullif(trim(p_browser), ''), browser),
        operating_system = coalesce(nullif(trim(p_operating_system), ''), operating_system),
        ip_prefix = coalesce(nullif(trim(p_ip_prefix), ''), ip_prefix),
        country_hint = coalesce(nullif(trim(p_country_hint), ''), country_hint)
      where id = v_existing.id;

      select count(*) into v_active_count
      from public.user_device_sessions
      where user_id = p_user_id and status = 'active';

      return query select true, 'existing_active', v_existing.id, v_active_count;
      return;
    end if;

    if v_existing.status = 'revoked' then
      select count(*) into v_active_count
      from public.user_device_sessions
      where user_id = p_user_id and status = 'active';

      return query select false, 'session_revoked', v_existing.id, v_active_count;
      return;
    end if;
  end if;

  select count(*) into v_active_count
  from public.user_device_sessions
  where user_id = p_user_id and status = 'active';

  if v_active_count >= 2 then
    return query select false, 'device_limit_reached', null::uuid, v_active_count;
    return;
  end if;

  insert into public.user_device_sessions (
    user_id,
    session_identifier,
    device_name,
    device_type,
    browser,
    operating_system,
    ip_prefix,
    country_hint,
    user_agent_hash,
    status
  )
  values (
    p_user_id,
    p_session_identifier,
    coalesce(nullif(trim(p_device_name), ''), 'Web Browser'),
    case when p_device_type in ('desktop', 'mobile', 'tablet', 'unknown') then p_device_type else 'unknown' end,
    coalesce(nullif(trim(p_browser), ''), 'Unknown'),
    coalesce(nullif(trim(p_operating_system), ''), 'Unknown'),
    p_ip_prefix,
    p_country_hint,
    p_user_agent_hash,
    'active'
  )
  on conflict (user_id, session_identifier) do update
  set
    status = 'active',
    revoked_at = null,
    last_active_at = timezone('utc', now()),
    device_name = excluded.device_name,
    device_type = excluded.device_type,
    browser = excluded.browser,
    operating_system = excluded.operating_system,
    ip_prefix = excluded.ip_prefix,
    country_hint = excluded.country_hint,
    user_agent_hash = excluded.user_agent_hash
  returning id into v_new_id;

  select count(*) into v_active_count
  from public.user_device_sessions
  where user_id = p_user_id and status = 'active';

  return query select true, 'registered', v_new_id, v_active_count;
end;
$$;

revoke all on function public.register_or_validate_device_session(uuid, text, text, text, text, text, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.register_or_validate_device_session(uuid, text, text, text, text, text, text, text, text, integer) to service_role;

-- ============================================================================
-- 7. SETTINGS, FAVORITES, PRACTICE HISTORY & NOTIFICATIONS
-- ============================================================================
create table if not exists public.student_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  learning_reminders boolean not null default true,
  course_updates boolean not null default true,
  account_notifications boolean not null default true,
  email_notifications boolean not null default true,
  marketing_consent boolean not null default false,
  deletion_requested_at timestamptz,
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.student_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('kirtan', 'chord', 'scale', 'progression', 'exercise')),
  item_id text not null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, item_type, item_id)
);

create table if not exists public.practice_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  studio_section text not null check (studio_section in ('kirtans', 'scales', 'chords', 'family_chords', 'progressions', 'transpose', 'sound_room', 'practice_quiz')),
  item_type text not null,
  item_id text not null,
  title text not null,
  musical_key text,
  duration_seconds integer not null default 0,
  score integer,
  metadata jsonb not null default '{}'::jsonb,
  practiced_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_practice_history_user_time
  on public.practice_history (user_id, practiced_at desc);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text not null default '',
  category text not null default 'course' check (category in ('course', 'security', 'practice', 'account')),
  href text,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id, is_read, created_at desc);

-- ============================================================================
-- 8. PRACTICE STUDIO DOMAIN TABLES
-- ============================================================================
create table if not exists public.kirtans (
  id text primary key,
  slug text not null unique,
  title text not null,
  level text not null default 'Beginner' check (level in ('Beginner', 'Intermediate', 'Devotional')),
  deity_category text not null default 'Universal',
  original_key text not null,
  learning_key text not null,
  scale_type text not null check (scale_type in ('Major', 'Minor')),
  tempo text not null default '72 BPM',
  description text not null default '',
  meaning text not null default '',
  cover_image text default '/course_images/justprem-kirtan.png',
  audio_url text,
  bunny_video_id text,
  pdf_storage_path text,
  pdf_file_name text,
  is_public_preview boolean not null default false,
  is_published boolean not null default true,
  sort_order integer not null default 1,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.kirtan_lyrics (
  id uuid primary key default gen_random_uuid(),
  kirtan_id text not null references public.kirtans(id) on delete cascade,
  line_order integer not null,
  stanza_label text not null default 'Verse',
  segments jsonb not null default '[]'::jsonb,
  phonetic_line text not null default '',
  translation_line text not null default ''
);

create index if not exists idx_kirtan_lyrics_order
  on public.kirtan_lyrics (kirtan_id, line_order);

create table if not exists public.kirtan_chords (
  id uuid primary key default gen_random_uuid(),
  kirtan_id text not null references public.kirtans(id) on delete cascade,
  chord_symbol text not null,
  roman_numeral text not null default '',
  sort_order integer not null default 1
);

create table if not exists public.musical_scales (
  id text primary key,
  name text not null,
  scale_type text not null,
  intervals jsonb not null,
  swara_pattern jsonb not null,
  formula text not null,
  mood text not null default '',
  description text not null default '',
  is_public_preview boolean not null default false,
  sort_order integer not null default 1
);

create table if not exists public.ragas (
  id text primary key,
  name text not null,
  thaat text not null,
  aroha text not null,
  avaroha text not null,
  vadi text not null,
  samvadi text not null,
  time_of_day text not null,
  mood text not null,
  description text not null default '',
  related_scale_id text references public.musical_scales(id) on delete set null,
  is_public_preview boolean not null default false,
  sort_order integer not null default 1
);

create table if not exists public.chord_library (
  id text primary key,
  root_note text not null,
  quality text not null check (quality in ('Major', 'Minor', 'Diminished', 'Suspended')),
  symbol text not null,
  intervals jsonb not null,
  fingering text not null default '1 - 3 - 5',
  mood text not null default '',
  description text not null default '',
  sort_order integer not null default 1
);

create table if not exists public.chord_progressions (
  id text primary key,
  name text not null,
  scale_quality text not null check (scale_quality in ('Major', 'Minor')),
  roman_formula text not null,
  default_key text not null,
  chords jsonb not null,
  bpm_suggestion integer not null default 72,
  song_examples jsonb not null default '[]'::jsonb,
  description text not null default '',
  sort_order integer not null default 1
);

create table if not exists public.practice_exercises (
  id text primary key,
  title text not null,
  category text not null check (category in ('note_recognition', 'vocal_sargam', 'chord_switching', 'bellows_rhythm', 'kirtan_flow')),
  difficulty text not null default 'Beginner',
  instructions text not null,
  recommended_key text not null default 'C',
  recommended_bpm integer not null default 72,
  duration_minutes integer not null default 10,
  is_public_preview boolean not null default false,
  sort_order integer not null default 1
);

-- ============================================================================
-- 9. ROW-LEVEL SECURITY POLICIES
-- ============================================================================
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.course_resources enable row level security;
alter table public.lesson_resources enable row level security;
alter table public.resource_download_logs enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.user_device_sessions enable row level security;
alter table public.student_settings enable row level security;
alter table public.student_favorites enable row level security;
alter table public.practice_history enable row level security;
alter table public.notifications enable row level security;
alter table public.kirtans enable row level security;
alter table public.kirtan_lyrics enable row level security;
alter table public.kirtan_chords enable row level security;
alter table public.musical_scales enable row level security;
alter table public.ragas enable row level security;
alter table public.chord_library enable row level security;
alter table public.chord_progressions enable row level security;
alter table public.practice_exercises enable row level security;

-- Public course metadata
drop policy if exists "Public can read published courses" on public.courses;
create policy "Public can read published courses"
  on public.courses for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Public can read published modules" on public.course_modules;
create policy "Public can read published modules"
  on public.course_modules for select to anon, authenticated
  using (is_published = true);

-- Lessons: students see lessons only if enrolled (or preview)
drop policy if exists "Enrolled students read published lessons" on public.lessons;
create policy "Enrolled students read published lessons"
  on public.lessons for select to authenticated
  using (
    is_published = true
    and (is_preview = true or public.has_active_enrollment(auth.uid(), course_id))
  );

-- Lesson progress: strictly own records
drop policy if exists "Students manage own lesson progress" on public.lesson_progress;
create policy "Students manage own lesson progress"
  on public.lesson_progress for all to authenticated
  using (auth.uid() = user_id and public.has_active_enrollment(auth.uid(), course_id))
  with check (auth.uid() = user_id and public.has_active_enrollment(auth.uid(), course_id));

-- Module & lesson resources: enrolled only
drop policy if exists "Enrolled students read module resources" on public.course_resources;
create policy "Enrolled students read module resources"
  on public.course_resources for select to authenticated
  using (is_published = true and public.has_active_enrollment(auth.uid(), course_id));

drop policy if exists "Enrolled students read lesson resources" on public.lesson_resources;
create policy "Enrolled students read lesson resources"
  on public.lesson_resources for select to authenticated
  using (is_published = true and public.has_active_enrollment(auth.uid(), course_id));

-- Download logs: strictly own rows
drop policy if exists "Students view own download logs" on public.resource_download_logs;
create policy "Students view own download logs"
  on public.resource_download_logs for select to authenticated
  using (auth.uid() = user_id);

-- Quizzes: enrolled students read quiz headers; quiz_questions stays service_role only so correct_options cannot leak!
drop policy if exists "Enrolled students read quizzes" on public.quizzes;
create policy "Enrolled students read quizzes"
  on public.quizzes for select to authenticated
  using (is_published = true and (scope = 'studio' or public.has_active_enrollment(auth.uid(), course_id)));

revoke all on public.quiz_questions from anon, authenticated;
grant all on public.quiz_questions to service_role;

drop policy if exists "Students read own quiz attempts" on public.quiz_attempts;
create policy "Students read own quiz attempts"
  on public.quiz_attempts for select to authenticated
  using (auth.uid() = user_id);

-- Device sessions: read own devices; mutations via server/RPC only
drop policy if exists "Students view own device sessions" on public.user_device_sessions;
create policy "Students view own device sessions"
  on public.user_device_sessions for select to authenticated
  using (auth.uid() = user_id);

-- Student settings, favorites, practice history, notifications: own rows only
drop policy if exists "Students manage own settings" on public.student_settings;
create policy "Students manage own settings"
  on public.student_settings for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students manage own favorites" on public.student_favorites;
create policy "Students manage own favorites"
  on public.student_favorites for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students manage own practice history" on public.practice_history;
create policy "Students manage own practice history"
  on public.practice_history for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Students manage own notifications" on public.notifications;
create policy "Students manage own notifications"
  on public.notifications for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Practice studio tables: accessible to enrolled students or public previews
drop policy if exists "Studio access for kirtans" on public.kirtans;
create policy "Studio access for kirtans"
  on public.kirtans for select to authenticated
  using (is_published = true and (is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation')));

drop policy if exists "Studio access for kirtan lyrics" on public.kirtan_lyrics;
create policy "Studio access for kirtan lyrics"
  on public.kirtan_lyrics for select to authenticated
  using (
    exists (
      select 1 from public.kirtans k
      where k.id = kirtan_lyrics.kirtan_id
        and (k.is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'))
    )
  );

drop policy if exists "Studio access for kirtan chords" on public.kirtan_chords;
create policy "Studio access for kirtan chords"
  on public.kirtan_chords for select to authenticated
  using (
    exists (
      select 1 from public.kirtans k
      where k.id = kirtan_chords.kirtan_id
        and (k.is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'))
    )
  );

drop policy if exists "Studio access for musical scales" on public.musical_scales;
create policy "Studio access for musical scales"
  on public.musical_scales for select to authenticated
  using (is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'));

drop policy if exists "Studio access for ragas" on public.ragas;
create policy "Studio access for ragas"
  on public.ragas for select to authenticated
  using (is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'));

drop policy if exists "Studio access for chords" on public.chord_library;
create policy "Studio access for chords"
  on public.chord_library for select to authenticated
  using (public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'));

drop policy if exists "Studio access for progressions" on public.chord_progressions;
create policy "Studio access for progressions"
  on public.chord_progressions for select to authenticated
  using (public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'));

drop policy if exists "Studio access for practice exercises" on public.practice_exercises;
create policy "Studio access for practice exercises"
  on public.practice_exercises for select to authenticated
  using (is_public_preview = true or public.has_active_enrollment(auth.uid(), 'recorded-bhakti-foundation'));

-- ============================================================================
-- 10. PRIVATE STORAGE BUCKET FOR COURSE & LESSON PDFs
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-resources',
  'course-resources',
  false,
  26214400,
  array['application/pdf']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- 11. SEED EXACT 108 HARMONIUM COURSE CURRICULUM (5 MODULES, 21 LESSONS)
-- ============================================================================
insert into public.courses (id, slug, title, subtitle, description, thumbnail_url, price_eur, total_modules, total_lessons, is_published)
values (
  'recorded-bhakti-foundation',
  '108-harmonium-course',
  '108 Harmonium Course',
  'A journey into harmonium, singing and devotional music.',
  'Understand the basics of music, recognise notes, play simple scales and chords, sing along with your harmonium and play your first kirtans.',
  '/course_images/justprem-kirtan.png',
  108,
  5,
  21,
  true
)
on conflict (id) do update
set
  title = excluded.title,
  subtitle = excluded.subtitle,
  total_modules = excluded.total_modules,
  total_lessons = excluded.total_lessons,
  is_published = excluded.is_published;

insert into public.course_modules (id, course_id, module_number, title, subtitle, purpose, key_principles, sort_order)
values
(
  'module-1', 'recorded-bhakti-foundation', '01',
  'THE AWAKENING OF SOUND',
  'Discover music as a path of devotion.',
  'A gentle introduction to the people, ideas and devotional practices at the heart of Just Prem – Sound of Devotion.',
  '["Meet the course teachers and team.", "Understand the foundations of Bhakti Yoga.", "Discover the inspiration behind the course.", "Explore Nada Yoga, sound, chanting and mantra."]'::jsonb,
  1
),
(
  'module-2', 'recorded-bhakti-foundation', '02',
  'MEET YOUR HARMONIUM',
  'Become comfortable with your instrument.',
  'Get to know the harmonium step by step, find a comfortable way to play and begin recognising notes.',
  '["Learn the parts of your harmonium.", "Use the bellows and place your fingers.", "Practise comfortable sitting posture and hand position.", "Find Sa Re Ga Ma Pa Dha Ni Sa on the keys."]'::jsonb,
  2
),
(
  'module-3', 'recorded-bhakti-foundation', '03',
  'FIND YOUR VOICE',
  'Explore singing with patience and confidence.',
  'Begin with simple listening and vocal exercises, then connect your voice with the notes on your harmonium.',
  '["Learn the basic Sargam sequence.", "Build confidence through practice.", "Try gentle pitch and listening exercises.", "Sing along with your harmonium."]'::jsonb,
  3
),
(
  'module-4', 'recorded-bhakti-foundation', '04',
  'UNDERSTANDING THE LANGUAGE OF MUSIC',
  'Learn the basics you need to start playing.',
  'Make scales and chords approachable, with foundational examples and a simple way to understand which chords work together.',
  '["Understand the difference between major and minor.", "Learn A, B, C and D major and minor scales.", "Learn A, B, C and D major and minor chords.", "Discover simple chord families."]'::jsonb,
  4
),
(
  'module-5', 'recorded-bhakti-foundation', '05',
  'YOUR FIRST KIRTAN',
  'Bring the foundations together through devotional music.',
  'Explore how chords support a song, learn beginner-friendly kirtans and bring voice and harmonium together in practice.',
  '["Understand simple chord progressions.", "Practise singing and playing together.", "Learn your first devotional songs.", "Continue with guided musical meditation and free singing."]'::jsonb,
  5
)
on conflict (id) do update
set
  title = excluded.title,
  subtitle = excluded.subtitle,
  purpose = excluded.purpose,
  key_principles = excluded.key_principles,
  sort_order = excluded.sort_order;

insert into public.lessons (id, course_id, module_id, lesson_number, title, description, lesson_type, content_markdown, practice_instructions, duration_seconds, preview_video_url, is_preview, sort_order)
values
('1.1', 'recorded-bhakti-foundation', 'module-1', '1.1', 'Welcome to Just Prem', 'Meet your teachers and team, and learn how to find your way through the course.', 'video', 'Welcome to Just Prem – Sound of Devotion. In this opening session, meet your guides and understand how to move steadily through the five modules without rushing.', 'Watch with a calm mind. Notice how the course is paced for reflection and daily 15-minute practice.', 480, '/api/student/media/course-video?lessonId=1.1', true, 1),
('1.2', 'recorded-bhakti-foundation', 'module-1', '1.2', 'My Journey with Music & Bhakti', 'The personal inspiration behind this course and the path of devotional music.', 'video', 'Explore the story behind Just Prem and how harmonium, chanting and kirtan grew from personal devotion into a shared musical sanctuary.', 'Reflect on what drew you to the harmonium and set a quiet intention for your 108 Harmonium Course journey.', 620, null, false, 2),
('1.3', 'recorded-bhakti-foundation', 'module-1', '1.3', 'Introduction to Bhakti Yoga', 'An introduction to devotion and music as a way to connect with the heart.', 'theory', 'Bhakti Yoga is the yoga of love and devotion. Sound and chanting are not performances — they become a bridge between breath, heart and awareness.', 'Before opening your harmonium today, take three slow breaths and listen to silence for 60 seconds.', 540, null, false, 3),
('1.4', 'recorded-bhakti-foundation', 'module-1', '1.4', 'Introduction to Nada Yoga', 'Discover the role of sound, chanting and mantras in devotional practice.', 'theory', 'Nada Yoga teaches that all creation hums with subtle vibration. Chanting mantras aligns your voice, nervous system and attention with stillness.', 'Chant a gentle sustained Om for 5 minutes alongside a tanpura drone in C or C# inside Practice Studio.', 580, null, false, 4),

('2.1', 'recorded-bhakti-foundation', 'module-2', '2.1', 'Getting to Know Your Harmonium', 'A friendly introduction to the harmonium''s parts, keys, bellows and reeds.', 'video', 'Understand the air chamber, main and drone stops, coupler, reed banks, and wooden keys so you care for your instrument with ease.', 'Inspect your harmonium stops gently and ensure the bellows lock is open before pumping.', 690, null, false, 5),
('2.2', 'recorded-bhakti-foundation', 'module-2', '2.2', 'How to Play', 'Explore sitting posture, hand and finger placement, and a steady bellows technique.', 'practice', 'Discover relaxed shoulder and sit-bone posture, gentle curved fingers on the keys, and smooth left-hand bellows pumping without jerky air breaks.', 'Practise steady silent bellows pumping for 3 minutes, then hold a single C note continuously across 4 bellows cycles.', 740, null, false, 6),
('2.3', 'recorded-bhakti-foundation', 'module-2', '2.3', 'Discovering the Musical Notes', 'Find Sa Re Ga Ma Pa Dha Ni Sa on your harmonium and begin to recognise notes by listening and playing.', 'practice', 'Learn how the black-key groups of 2 and 3 give you instant orientation across the keyboard and locate Sa Re Ga Ma Pa Dha Ni Sa clearly.', 'Play Sa–Re–Ga–Ma–Pa–Dha–Ni–Sa slowly ascending and descending using thumb-under pivots.', 810, null, false, 7),

('2.4', 'recorded-bhakti-foundation', 'module-2', '2.4', 'Chapter 4', 'Module 02 chapter video.', 'video', '', '', 0, null, false, 8),
('2.5', 'recorded-bhakti-foundation', 'module-2', '2.5', 'Chapter 5', 'Module 02 chapter video.', 'video', '', '', 0, null, false, 9),
('2.6', 'recorded-bhakti-foundation', 'module-2', '2.6', 'Chapter 6', 'Module 02 chapter video.', 'video', '', '', 0, null, false, 10),
('2.7', 'recorded-bhakti-foundation', 'module-2', '2.7', 'Chapter 7', 'Module 02 chapter video.', 'video', '', '', 0, null, false, 11),

('3.1', 'recorded-bhakti-foundation', 'module-3', '3.1', 'Introduction to Sargam', 'Learn Sa Re Ga Ma Pa Dha Ni Sa as a simple way to explore musical notes with your voice.', 'theory', 'Sargam connects what your ear hears with what your voice sings and what your hand touches. Learn the seven pure (Shuddha) swaras and movable Sa.', 'Sing each swara name clearly while holding the key softly so ear and voice lock onto the pitch.', 600, null, false, 12),
('3.2', 'recorded-bhakti-foundation', 'module-3', '3.2', 'Your First Vocal Practice', 'Gentle exercises to develop pitch, listening and confidence, at a pace that feels comfortable.', 'practice', 'Humming (Bhramari), breath release, and gentle two-note and three-note Sargam motifs help free your natural speaking voice for devotion.', 'Spend 5 minutes humming Sa and Pa with relaxed jaw, then practise Sa–Re–Ga–Re–Sa at 70 BPM.', 780, null, false, 13),
('3.3', 'recorded-bhakti-foundation', 'module-3', '3.3', 'Singing with Your Harmonium', 'Connect your voice with the notes you play and begin singing along with your instrument.', 'practice', 'Coordinate bellows pressure, finger movement and gentle singing without forcing volume. Listen first, play gently, then join your voice.', 'Choose a comfortable Sa key in Practice Studio and echo 3-note melodies with the tanpura drone.', 840, null, false, 14),

('4.1', 'recorded-bhakti-foundation', 'module-4', '4.1', 'Introduction to Scales', 'Understand what a scale is and explore the difference between major and minor sounds.', 'theory', 'Learn the Tone–Tone–Semitone scale pattern, why Major feels open and sunlit, and why Natural Minor feels contemplative and devotional.', 'Listen to C Major vs C Minor side by side in Studio Scales & Ragas and describe the emotional shift.', 660, null, false, 15),
('4.2', 'recorded-bhakti-foundation', 'module-4', '4.2', 'Your First Four Scales', 'Practise A, B, C and D major and minor scales on your harmonium.', 'practice', 'Build A, B, C and D major and natural minor scales step by step with finger numbering so every song key feels familiar.', 'Practise C Major, D Major, A Minor and B Minor ascending and descending cleanly at 80 BPM.', 920, null, false, 16),
('4.3', 'recorded-bhakti-foundation', 'module-4', '4.3', 'Your First Four Chords', 'Learn A, B, C and D major and minor chords as foundations for accompanying songs.', 'practice', 'Form triads (Root, 3rd, 5th) across A, B, C and D major and minor with clean hand shapes and minimal finger travel.', 'Hold each triad for 4 beats in your left bellows rhythm, alternating between Major and Minor.', 880, null, false, 17),
('4.4', 'recorded-bhakti-foundation', 'module-4', '4.4', 'Understanding Chord Families', 'Learn simple formulas that help you discover which chords belong together.', 'theory', 'Discover why I, IV, V and vi belong naturally together in Major keys, and how i, VI, III and VII frame devotional minor chants.', 'Open Practice Studio -> Family Chords and trace the chords inside C Major and A Minor.', 720, null, false, 18),

('5.1', 'recorded-bhakti-foundation', 'module-5', '5.1', 'Understanding Chord Progressions', 'See how chords can work together to support the flow of a song.', 'theory', 'Feel harmonic tension and rest across real devotional loops such as I–IV–V–I, I–V–vi–IV and i–VII–VI–V.', 'Loop C – F – G – C and Am – G – F – Em in Practice Studio Progressions while keeping steady bellows.', 750, null, false, 19),
('5.2', 'recorded-bhakti-foundation', 'module-5', '5.2', 'Learning Your First Kirtans', 'Learn Sita Ram, Hare Krishna, Gurudev, Shiva Shambho, Kali Durge, Hanuman and Ganesha using the scales and chords introduced in the course.', 'kirtan', 'Apply your scales and chord progressions to beloved devotional kirtans in comfortable beginner keys.', 'Open Om Gan Ganapataye or Om Namah Shivaya in Practice Studio -> Kirtans and test Transpose to match your voice.', 1140, null, false, 20),
('5.3', 'recorded-bhakti-foundation', 'module-5', '5.3', 'Singing & Playing Together', 'Put your first notes, chords and vocal practice together in a gentle musical practice.', 'practice', 'Bring breath, bellows, chords, melody and devotional offering together into a serene personal sadhana.', 'Complete one slow meditative chant from start to finish in Sound Room with Tanpura and Metronome.', 960, null, false, 21)
on conflict (id) do update
set
  title = excluded.title,
  description = excluded.description,
  lesson_type = excluded.lesson_type,
  content_markdown = excluded.content_markdown,
  practice_instructions = excluded.practice_instructions,
  preview_video_url = excluded.preview_video_url,
  sort_order = excluded.sort_order;

-- ============================================================================
-- 12. SEED MODULE & LESSON RESOURCE METADATA + QUIZZES + STUDIO CATALOG
-- ============================================================================
insert into public.course_resources (course_id, module_id, title, resource_kind, file_name, storage_path, file_size_bytes, sort_order)
select * from (values
  ('recorded-bhakti-foundation', 'module-1', 'Module 01 Study Guide: Bhakti & Nada Yoga', 'study_guide', 'module-01-study-guide.pdf', 'modules/module-1/module-01-study-guide.pdf', 428000::bigint, 1),
  ('recorded-bhakti-foundation', 'module-2', 'Module 02 Workbook: Harmonium Anatomy & Swara Map', 'workbook', 'module-02-workbook.pdf', 'modules/module-2/module-02-workbook.pdf', 612000::bigint, 1),
  ('recorded-bhakti-foundation', 'module-3', 'Module 03 Vocal & Sargam Practice Booklet', 'workbook', 'module-03-vocal-booklet.pdf', 'modules/module-3/module-03-vocal-booklet.pdf', 514000::bigint, 1),
  ('recorded-bhakti-foundation', 'module-4', 'Module 04 Master Reference: A–D Scales & Chord Families', 'study_guide', 'module-04-scales-chords.pdf', 'modules/module-4/module-04-scales-chords.pdf', 784000::bigint, 1),
  ('recorded-bhakti-foundation', 'module-5', 'Module 05 Kirtan Songbook & Chord Charts', 'workbook', 'module-05-kirtan-songbook.pdf', 'modules/module-5/module-05-kirtan-songbook.pdf', 946000::bigint, 1)
) as v(course_id, module_id, title, resource_kind, file_name, storage_path, file_size_bytes, sort_order)
where not exists (
  select 1 from public.course_resources cr where cr.storage_path = v.storage_path
);

insert into public.lesson_resources (course_id, lesson_id, title, resource_kind, file_name, storage_path, file_size_bytes, sort_order)
select * from (values
  ('recorded-bhakti-foundation', '1.3', 'Lesson 1.3 Notes: Principles of Bhakti Yoga', 'notes', 'lesson-1-3-bhakti-notes.pdf', 'lessons/1.3/lesson-1-3-bhakti-notes.pdf', 245000::bigint, 1),
  ('recorded-bhakti-foundation', '2.2', 'Lesson 2.2 Exercise: Bellows & Finger Posture Sheet', 'exercise', 'lesson-2-2-bellows-posture.pdf', 'lessons/2.2/lesson-2-2-bellows-posture.pdf', 312000::bigint, 1),
  ('recorded-bhakti-foundation', '2.3', 'Lesson 2.3 Keyboard Chart: Sa Re Ga Ma Pa Dha Ni Sa', 'practice_sheet', 'lesson-2-3-sargam-keys.pdf', 'lessons/2.3/lesson-2-3-sargam-keys.pdf', 298000::bigint, 1),
  ('recorded-bhakti-foundation', '4.2', 'Lesson 4.2 Practice Sheet: A, B, C & D Scales', 'practice_sheet', 'lesson-4-2-four-scales.pdf', 'lessons/4.2/lesson-4-2-four-scales.pdf', 364000::bigint, 1),
  ('recorded-bhakti-foundation', '4.3', 'Lesson 4.3 Chord Diagrams: A, B, C & D Major & Minor', 'practice_sheet', 'lesson-4-3-four-chords.pdf', 'lessons/4.3/lesson-4-3-four-chords.pdf', 351000::bigint, 1),
  ('recorded-bhakti-foundation', '5.2', 'Lesson 5.2 Complete Lyric & Chord Lead Sheets', 'practice_sheet', 'lesson-5-2-kirtan-sheets.pdf', 'lessons/5.2/lesson-5-2-kirtan-sheets.pdf', 520000::bigint, 1)
) as v(course_id, lesson_id, title, resource_kind, file_name, storage_path, file_size_bytes, sort_order)
where not exists (
  select 1 from public.lesson_resources lr where lr.storage_path = v.storage_path
);

-- Quizzes (Lesson + Module assessments)
insert into public.quizzes (id, course_id, module_id, lesson_id, scope, title, description, passing_score, allow_retake, is_required)
values
('quiz-module-1', 'recorded-bhakti-foundation', 'module-1', '1.4', 'module', 'Module 01 Reflection Check: Bhakti & Nada Yoga', 'Review the spiritual and sonic foundations introduced in Module 01.', 70, true, false),
('quiz-module-2', 'recorded-bhakti-foundation', 'module-2', '2.3', 'module', 'Module 02 Check: Harmonium Parts & Notes', 'Confirm you can identify harmonium parts and locate Sa–Ni comfortably.', 70, true, false),
('quiz-module-3', 'recorded-bhakti-foundation', 'module-3', '3.3', 'module', 'Module 03 Check: Sargam & Vocal Connection', 'Check your understanding of Sargam order and relaxed singing posture.', 70, true, false),
('quiz-module-4', 'recorded-bhakti-foundation', 'module-4', '4.4', 'module', 'Module 04 Assessment: Scales, Chords & Families', 'Verify your grasp of major/minor sounds and chord family formulas.', 70, true, true),
('quiz-module-5', 'recorded-bhakti-foundation', 'module-5', '5.1', 'module', 'Module 05 Final Knowledge Check: Progressions & Kirtan', 'Bring together chord progressions and devotional accompaniment.', 70, true, false)
on conflict (id) do nothing;

insert into public.quiz_questions (id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order)
values
('10000000-0000-4000-8000-000000000101', 'quiz-module-1', 'multiple_choice', 'In Nada Yoga, what does "Nada" primarily refer to?', '["Sacred sound and subtle vibration", "Only fast percussion rhythms", "Mechanical reed tuning", "Silent breathing alone"]'::jsonb, '[0]'::jsonb, 'Nada Yoga is the contemplative path of sacred sound and inner vibration.', 1),
('10000000-0000-4000-8000-000000000102', 'quiz-module-1', 'true_false', 'Bhakti Yoga treats devotional music primarily as a stage performance rather than a connection with the heart.', '["True", "False"]'::jsonb, '[1]'::jsonb, 'False — in Bhakti Yoga, chanting and harmonium serve devotion and sincere heart connection.', 2),
('10000000-0000-4000-8000-000000000201', 'quiz-module-2', 'multiple_choice', 'Which hand traditionally operates the harmonium bellows while the right hand plays melodies/chords?', '["Left hand pumps bellows, right hand plays keys", "Both hands pump bellows together", "Right hand pumps bellows only", "Feet operate bellows"]'::jsonb, '[0]'::jsonb, 'Right-handed harmonium playing typically places the left hand smoothly on the bellows and right hand on the keys.', 1),
('10000000-0000-4000-8000-000000000202', 'quiz-module-2', 'multiple_select', 'Select all good practices for beginner harmonium posture:', '["Keep shoulders relaxed rather than raised", "Support gentle curved fingers on the keys", "Hold breath while squeezing bellows", "Open the bellows lock before pumping"]'::jsonb, '[0, 1, 3]'::jsonb, 'Relaxed shoulders, curved fingers, and unlocking the bellows keep sound flowing smoothly.', 2),
('10000000-0000-4000-8000-000000000301', 'quiz-module-3', 'multiple_choice', 'What is the natural sequence of the seven Shuddha Swaras?', '["Sa Re Ga Ma Pa Dha Ni", "Sa Ga Re Ma Dha Pa Ni", "Sa Ma Ga Re Pa Ni Dha", "Pa Dha Ni Sa Re Ga Ma"]'::jsonb, '[0]'::jsonb, 'The seven pure swaras ascend in order: Sa Re Ga Ma Pa Dha Ni (returning to upper Sa).', 1),
('10000000-0000-4000-8000-000000000302', 'quiz-module-3', 'true_false', 'In Indian music, Sa is fixed to only the white C key for every singer.', '["True", "False"]'::jsonb, '[1]'::jsonb, 'False — Sa is movable so every student can pick a comfortable vocal pitch.', 2),
('10000000-0000-4000-8000-000000000401', 'quiz-module-4', 'multiple_choice', 'What differentiates a Major triad (Root – Major 3rd – 5th) from a Minor triad?', '["The 3rd note is lowered by one semitone in a Minor triad", "The 5th note is doubled", "Major chords use only black keys", "Minor chords have four notes"]'::jsonb, '[0]'::jsonb, 'Lowering the 3rd by one semitone shifts the triad from bright Major to reflective Minor.', 1),
('10000000-0000-4000-8000-000000000402', 'quiz-module-4', 'multiple_select', 'In C Major, which chords belong to the primary I – IV – V chord family?', '["C Major", "F Major", "G Major", "F# Major"]'::jsonb, '[0, 1, 2]'::jsonb, 'In C Major: I = C, IV = F, and V = G.', 2),
('10000000-0000-4000-8000-000000000501', 'quiz-module-5', 'multiple_choice', 'Which Roman numeral chord progression is classic for uplifting devotional kirtans in C Major (C – G – Am – F)?', '["I – V – vi – IV", "i – ii° – vii° – V", "IV – II – VI – III", "V – I – ii – vii°"]'::jsonb, '[0]'::jsonb, 'C (I) – G (V) – Am (vi) – F (IV) is the timeless I–V–vi–IV devotional progression.', 1)
on conflict (id) do nothing;

-- Seed Practice Studio Kirtans (including Om Gan Ganapataye & beginner 108 Course kirtans)
insert into public.kirtans (id, slug, title, level, deity_category, original_key, learning_key, scale_type, tempo, description, meaning, is_public_preview, sort_order)
values
('om-gan-ganapataye', 'om-gan-ganapataye', 'Om Gan Ganapataye', 'Beginner', 'Ganesha', 'C Major', 'C Major', 'Major', '72 BPM', 'Invocation to Lord Ganesha removing inner obstacles before beginning music and devotion.', 'Salutations to the remover of obstacles and guardian of auspicious beginnings.', true, 1),
('sita-ram', 'sita-ram', 'Sita Ram Hanuman', 'Beginner', 'Rama & Sita', 'C Major', 'C Major', 'Major', '74 BPM', 'Steady devotional chant balancing heart devotion and courageous service.', 'Honoring the union of sacred grace (Sita) and steadfast dharma (Rama).', false, 2),
('hare-krishna-foundation', 'hare-krishna-mahamantra', 'Hare Krishna Mahamantra', 'Beginner', 'Krishna', 'D Major', 'C Major', 'Major', '76 BPM', 'Classic four-chord call-and-response kirtan moving smoothly between I, V, vi and IV.', 'Prayer to the supreme source of divine joy and loving service.', false, 3),
('shiva-shambho', 'shiva-shambho', 'Shiva Shambho', 'Beginner', 'Shiva', 'A Minor', 'A Minor', 'Minor', '72 BPM', 'Deep contemplative chant anchored in Natural Minor chords Am, Dm, G and C.', 'Honoring Lord Shiva as the auspicious bringer of peace and transformation.', false, 4),
('gurudev-daya-karo', 'gurudev-daya-karo', 'Gurudev', 'Devotional', 'Guru Bhakti', 'A Minor', 'A Minor', 'Minor', '68 BPM', 'Humble prayer of gratitude for spiritual guidance and inner clarity.', 'Prayer asking the inner teacher for compassion and steadiness.', false, 5),
('kali-durge', 'kali-durge', 'Kali Durge Namo Namah', 'Intermediate', 'Devi', 'D Minor', 'A Minor', 'Minor', '78 BPM', 'Empowering chant honoring feminine spiritual strength and protection.', 'Repeated salutations to the fierce compassionate Mother.', false, 6),
('om-namah-shivaya', 'om-namah-shivaya', 'Om Namah Shivaya', 'Beginner', 'Shiva', 'C Major', 'C Major', 'Major', '64 BPM', 'Five-syllable mantra ideal for beginners building steady left-hand bellows.', 'I bow to the auspicious inner consciousness within all beings.', true, 7)
on conflict (id) do nothing;

insert into public.kirtan_lyrics (id, kirtan_id, line_order, stanza_label, segments, phonetic_line, translation_line)
values
('20000000-0000-4000-8000-000000000101', 'om-gan-ganapataye', 1, 'Chorus', '[{"chord":"C","text":"Om Gan Ganapataye "},{"chord":"F","text":"Namo Namah"},{"chord":"G","text":" · Sri Siddhi Vinayaka "},{"chord":"C","text":"Namo Namah"}]'::jsonb, 'Om Gam Ga-na-pa-ta-ye Na-mo Na-mah', 'Salutations to Ganesha, bestower of auspiciousness.'),
('20000000-0000-4000-8000-000000000102', 'om-gan-ganapataye', 2, 'Refrain', '[{"chord":"Am","text":"Ashta Vinayaka "},{"chord":"F","text":"Namo Namah · "},{"chord":"G","text":"Ganapati Bappa "},{"chord":"C","text":"Morya"}]'::jsonb, 'Ash-ta Vi-na-ya-ka Na-mo Na-mah', 'We bow to the eight sacred forms of Ganesha.'),
('20000000-0000-4000-8000-000000000201', 'sita-ram', 1, 'Chorus', '[{"chord":"C","text":"Sita Ram Sita Ram "},{"chord":"F","text":"Sita Ram Bolo · "},{"chord":"G","text":"Radhe Shyam Radhe Shyam "},{"chord":"C","text":"Radhe Shyam Bolo"}]'::jsonb, 'Si-ta Ram Si-ta Ram Bo-lo', 'Sing the sacred names of Sita-Ram and Radhe-Shyam.'),
('20000000-0000-4000-8000-000000000301', 'hare-krishna-foundation', 1, 'Mantra Line 1', '[{"chord":"C","text":"Hare Krishna Hare Krishna · "},{"chord":"G","text":"Krishna Krishna Hare Hare"}]'::jsonb, 'Ha-re Krish-na Ha-re Krish-na', 'O divine energy and source of bliss, draw me closer.'),
('20000000-0000-4000-8000-000000000302', 'hare-krishna-foundation', 2, 'Mantra Line 2', '[{"chord":"Am","text":"Hare Rama Hare Rama · "},{"chord":"F","text":"Rama Rama Hare Hare"}]'::jsonb, 'Ha-re Ra-ma Ha-re Ra-ma', 'Fill the mind and breath with loving remembrance.'),
('20000000-0000-4000-8000-000000000401', 'shiva-shambho', 1, 'Chorus', '[{"chord":"Am","text":"Jaya Jaya Shiva Shambho · "},{"chord":"Dm","text":"Jaya Jaya Shiva Shambho · "},{"chord":"G","text":"Mahadeva "},{"chord":"C","text":"Shambho"}]'::jsonb, 'Ja-ya Ja-ya Shi-va Sham-bho', 'Victory to the auspicious, peaceful Lord Shiva.'),
('20000000-0000-4000-8000-000000000501', 'gurudev-daya-karo', 1, 'Chorus', '[{"chord":"Am","text":"Gurudev Kripa Karo · "},{"chord":"G","text":"Deen Bandhu "},{"chord":"F","text":"Daya Karo "},{"chord":"Am","text":"Gurudev"}]'::jsonb, 'Gu-ru-dev Kri-pa Ka-ro', 'Graceful teacher, shower compassion upon this heart.'),
('20000000-0000-4000-8000-000000000601', 'kali-durge', 1, 'Chorus', '[{"chord":"Am","text":"Kali Durge Namo Namah · "},{"chord":"G","text":"Kali Durge Namo Namah · "},{"chord":"F","text":"Uma Parvati "},{"chord":"E","text":"Ananda Ma"}]'::jsonb, 'Ka-li Dur-ge Na-mo Na-mah', 'Salutations to Mother Kali and Durga, embodiment of fearless love.'),
('20000000-0000-4000-8000-000000000701', 'om-namah-shivaya', 1, 'Chorus', '[{"chord":"C","text":"Om Namah Shivaya · "},{"chord":"F","text":"Om Namah Shivaya · "},{"chord":"G","text":"Hara Hara Bhole "},{"chord":"C","text":"Namah Shivaya"}]'::jsonb, 'Om Na-mah Shi-va-ya', 'I bow to the silent awareness dwelling within.')
on conflict (id) do nothing;

insert into public.kirtan_chords (id, kirtan_id, chord_symbol, roman_numeral, sort_order)
values
('30000000-0000-4000-8000-000000000101', 'om-gan-ganapataye', 'C', 'I', 1),
('30000000-0000-4000-8000-000000000102', 'om-gan-ganapataye', 'F', 'IV', 2),
('30000000-0000-4000-8000-000000000103', 'om-gan-ganapataye', 'G', 'V', 3),
('30000000-0000-4000-8000-000000000104', 'om-gan-ganapataye', 'Am', 'vi', 4)
on conflict (id) do nothing;

insert into public.musical_scales (id, name, scale_type, intervals, swara_pattern, formula, mood, description, is_public_preview, sort_order)
values
('major-bilawal', 'Major (Bilawal Thaat)', 'Major', '[0,2,4,5,7,9,11]'::jsonb, '["Sa","Re","Ga","Ma","Pa","Dha","Ni"]'::jsonb, 'T – T – S – T – T – T – S', 'Bright, peaceful, devotional sunlight', 'All pure Shuddha swaras. Ideal foundation for uplifting kirtans.', true, 1),
('natural-minor-asavari', 'Natural Minor (Asavari Thaat)', 'Minor', '[0,2,3,5,7,8,10]'::jsonb, '["Sa","Re","ga","Ma","Pa","dha","ni"]'::jsonb, 'T – S – T – T – S – T – T', 'Reflective, longing, inward', 'Komal Ga, Komal Dha and Komal Ni create deep devotional longing.', false, 2),
('bhairav', 'Bhairav Thaat', 'Raga Scale', '[0,1,4,5,7,8,11]'::jsonb, '["Sa","re","Ga","Ma","Pa","dha","Ni"]'::jsonb, 'S – A2 – S – T – S – A2 – S', 'Early dawn serenity & reverence', 'Komal Re and Komal Dha against Shuddha Ga and Ni bring morning stillness.', false, 3),
('yaman-kalyan', 'Kalyan Thaat (Yaman)', 'Raga Scale', '[0,2,4,6,7,9,11]'::jsonb, '["Sa","Re","Ga","Ma′","Pa","Dha","Ni"]'::jsonb, 'T – T – T – S – T – T – S', 'Evening grace & devotion', 'Tivra Ma lifts the fourth toward Pa with luminous evening warmth.', false, 4)
on conflict (id) do nothing;

insert into public.ragas (id, name, thaat, aroha, avaroha, vadi, samvadi, time_of_day, mood, description, related_scale_id, is_public_preview, sort_order)
values
('raga-yaman', 'Raga Yaman', 'Kalyan', 'Ni Re Ga Ma′ Dha Ni Sa′', 'Sa′ Ni Dha Pa Ma′ Ga Re Sa', 'Ga', 'Ni', 'Evening (1st Prahar of Night)', 'Devotional grace, calm wonder', 'One of the most approachable evening ragas for bhajan and harmonium phrasing.', 'yaman-kalyan', true, 1),
('raga-bhairav', 'Raga Bhairav', 'Bhairav', 'Sa re Ga Ma Pa dha Ni Sa′', 'Sa′ Ni dha Pa Ma Ga re Sa', 'dha', 're', 'Early Morning (Dawn)', 'Grounded peace & majesty', 'Foundational dawn raga pairing soft oscillation on Komal Re and Komal Dha.', 'bhairav', false, 2),
('raga-bhoopali', 'Raga Bhoopali', 'Kalyan', 'Sa Re Ga Pa Dha Sa′', 'Sa′ Dha Pa Ga Re Sa', 'Ga', 'Dha', 'Evening', 'Clear, bright, childlike joy', 'Pentatonic evening raga omitting Ma and Ni, wonderful for vocal ear training.', 'major-bilawal', false, 3)
on conflict (id) do nothing;

insert into public.chord_library (id, root_note, quality, symbol, intervals, fingering, mood, description, sort_order)
values
('A-Major', 'A', 'Major', 'A', '[0,4,7]'::jsonb, '1 - 3 - 5 (A - C# - E)', 'Open & steady', 'Core Module 04 chord: A, C#, E.', 1),
('A-Minor', 'A', 'Minor', 'Am', '[0,3,7]'::jsonb, '1 - 3 - 5 (A - C - E)', 'Gentle & contemplative', 'All-white-key minor triad: A, C, E.', 2),
('B-Major', 'B', 'Major', 'B', '[0,4,7]'::jsonb, '1 - 3 - 5 (B - D# - F#)', 'Radiant & uplifting', 'Module 04 B Major triad: B, D#, F#.', 3),
('B-Minor', 'B', 'Minor', 'Bm', '[0,3,7]'::jsonb, '1 - 3 - 5 (B - D - F#)', 'Sweet longing', 'Module 04 B Minor triad: B, D, F#.', 4),
('C-Major', 'C', 'Major', 'C', '[0,4,7]'::jsonb, '1 - 3 - 5 (C - E - G)', 'Grounded & bright', 'Foundational white-key triad: C, E, G.', 5),
('C-Minor', 'C', 'Minor', 'Cm', '[0,3,7]'::jsonb, '1 - 3 - 5 (C - D# - G)', 'Deep & soulful', 'C Natural Minor home triad: C, Eb/D#, G.', 6),
('D-Major', 'D', 'Major', 'D', '[0,4,7]'::jsonb, '1 - 3 - 5 (D - F# - A)', 'Warm & celebratory', 'Module 04 D Major triad: D, F#, A.', 7),
('D-Minor', 'D', 'Minor', 'Dm', '[0,3,7]'::jsonb, '1 - 3 - 5 (D - F - A)', 'Prayerful & serene', 'White-key minor triad: D, F, A.', 8),
('F-Major', 'F', 'Major', 'F', '[0,4,7]'::jsonb, '1 - 3 - 5 (F - A - C)', 'Expansive IV chord', 'Essential companion chord in C Major.', 9),
('G-Major', 'G', 'Major', 'G', '[0,4,7]'::jsonb, '1 - 3 - 5 (G - B - D)', 'Dominant lift (V)', 'Resolves naturally back to C or Am.', 10)
on conflict (id) do nothing;

insert into public.chord_progressions (id, name, scale_quality, roman_formula, default_key, chords, bpm_suggestion, song_examples, description, sort_order)
values
('prog-1-4-5-1', 'Devotional Foundation (I – IV – V – I)', 'Major', 'I – IV – V – I', 'C', '["C","F","G","C"]'::jsonb, 72, '["Om Namah Shivaya","Sita Ram Hanuman"]'::jsonb, 'The simplest harmonic cycle for beginner kirtan accompaniment.', 1),
('prog-1-5-6-4', 'Sacred Circle (I – V – vi – IV)', 'Major', 'I – V – vi – IV', 'C', '["C","G","Am","F"]'::jsonb, 76, '["Hare Krishna Mahamantra","Om Gan Ganapataye"]'::jsonb, 'Beloved four-chord kirtan cycle blending joy and heartfelt longing.', 2),
('prog-minor-1-7-6-5', 'Bhakti Minor Descent (i – VII – VI – V)', 'Minor', 'i – VII – VI – V', 'A', '["Am","G","F","E"]'::jsonb, 68, '["Kali Durge","Gurudev"]'::jsonb, 'Expressive descending minor loop finishing on a bright V chord.', 3),
('prog-minor-1-4-7-3', 'Meditative Flow (i – iv – VII – III)', 'Minor', 'i – iv – VII – III', 'A', '["Am","Dm","G","C"]'::jsonb, 72, '["Shiva Shambho"]'::jsonb, 'Smooth circle movement from Am through Dm to G and C.', 4)
on conflict (id) do nothing;

insert into public.practice_exercises (id, title, category, difficulty, instructions, recommended_key, recommended_bpm, duration_minutes, is_public_preview, sort_order)
values
('ex-sargam-mirror', 'Shuddha Sargam Mirror Walk', 'vocal_sargam', 'Beginner', 'Play Sa Re Ga Ma Pa Dha Ni Sa ascending and descending at 72 BPM while singing each swara cleanly.', 'C', 72, 8, true, 1),
('ex-abcd-chords', 'Module 04 Four-Chord Pivot (A, B, C, D)', 'chord_switching', 'Beginner', 'Hold each major and minor chord for 4 slow beats, releasing tension before moving fingers.', 'C', 66, 10, false, 2),
('ex-bellows-breath', 'Four-Beat Smooth Bellows Continuity', 'bellows_rhythm', 'Beginner', 'Hold C Major triad softly without audible gaps when switching bellows direction every 4 beats.', 'C', 60, 6, true, 3),
('ex-om-gan-flow', 'Om Gan Ganapataye Transition Drill', 'kirtan_flow', 'Beginner', 'Practise moving cleanly between C, F, G and Am with a 72 BPM metronome click.', 'C', 72, 12, false, 4)
on conflict (id) do nothing;
