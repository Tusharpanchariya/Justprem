-- ============================================================================
-- JUSTPREM – BUNNY STREAM VIDEO INFRASTRUCTURE
-- Safe, additive, idempotent migration.
-- Reuses existing courses, course_modules, lessons, enrollments, user_roles.
-- Run once in Supabase Dashboard -> SQL Editor.
-- ============================================================================

-- ============================================================================
-- 1. COURSE_VIDEOS METADATA TABLE
-- ============================================================================
create table if not exists public.course_videos (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses(id) on delete cascade,
  module_id text not null references public.course_modules(id) on delete cascade,
  lesson_id text not null references public.lessons(id) on delete cascade,
  bunny_library_id text not null,
  bunny_collection_id text,
  bunny_video_id text not null,
  video_title text not null,
  original_file_name text not null,
  description text,
  video_duration_seconds integer check (video_duration_seconds is null or video_duration_seconds >= 0),
  video_size_bytes bigint check (video_size_bytes is null or video_size_bytes >= 0),
  thumbnail_url text,
  playback_url text,
  processing_status text not null default 'pending' check (
    processing_status in ('pending', 'uploading', 'uploaded', 'processing', 'ready', 'failed')
  ),
  upload_status text not null default 'pending' check (
    upload_status in ('pending', 'uploading', 'uploaded', 'completed', 'failed', 'cancelled')
  ),
  encode_progress integer not null default 0 check (encode_progress >= 0 and encode_progress <= 100),
  is_published boolean not null default false,
  display_order integer not null default 1 check (display_order >= 1),
  replaced_by_video_id uuid references public.course_videos(id) on delete set null,
  replaces_video_id uuid references public.course_videos(id) on delete set null,
  last_webhook_event_id text,
  last_webhook_status integer,
  error_message text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (bunny_video_id),
  unique (bunny_library_id, bunny_video_id)
);

create index if not exists idx_course_videos_hierarchy_pub
  on public.course_videos (course_id, module_id, lesson_id, is_published, processing_status, display_order);

create index if not exists idx_course_videos_status_updated
  on public.course_videos (processing_status, upload_status, updated_at desc);

create or replace function public.touch_course_videos_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_course_videos_updated_at on public.course_videos;
create trigger trg_course_videos_updated_at
  before update on public.course_videos
  for each row
  execute function public.touch_course_videos_updated_at();

-- ============================================================================
-- 2. IDEMPOTENT WEBHOOK AUDIT TABLE
-- ============================================================================
create table if not exists public.bunny_webhook_events (
  event_id text primary key,
  video_guid text not null,
  video_library_id text not null,
  status integer not null,
  raw_timestamp text,
  processed_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_bunny_webhook_events_video
  on public.bunny_webhook_events (video_guid, processed_at desc);

-- ============================================================================
-- 3. ROW-LEVEL SECURITY POLICIES
-- ============================================================================
alter table public.course_videos enable row level security;
revoke all on public.course_videos from anon;
grant select on public.course_videos to authenticated;
grant all on public.course_videos to service_role;

drop policy if exists "Students read ready published lesson videos" on public.course_videos;
create policy "Students read ready published lesson videos"
  on public.course_videos
  for select
  to authenticated
  using (
    is_published = true
    and processing_status = 'ready'
    and (
      public.has_active_enrollment(auth.uid(), course_id)
      or exists (
        select 1
        from public.lessons l
        where l.id = course_videos.lesson_id
          and l.is_preview = true
      )
    )
  );

drop policy if exists "Admins manage course videos" on public.course_videos;
create policy "Admins manage course videos"
  on public.course_videos
  for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

alter table public.bunny_webhook_events enable row level security;
revoke all on public.bunny_webhook_events from anon, authenticated;
grant all on public.bunny_webhook_events to service_role;

-- Backfill existing lessons.bunny_video_id entries cleanly if any already exist
insert into public.course_videos (
  course_id,
  module_id,
  lesson_id,
  bunny_library_id,
  bunny_video_id,
  video_title,
  original_file_name,
  video_duration_seconds,
  processing_status,
  upload_status,
  encode_progress,
  is_published,
  display_order
)
select
  l.course_id,
  l.module_id,
  l.id,
  l.bunny_library_id,
  l.bunny_video_id,
  l.title,
  l.title || '.mp4',
  l.duration_seconds,
  'ready',
  'completed',
  100,
  l.is_published,
  1
from public.lessons l
where l.bunny_library_id is not null
  and l.bunny_video_id is not null
  and l.bunny_library_id <> ''
  and l.bunny_video_id <> ''
on conflict (bunny_video_id) do nothing;
