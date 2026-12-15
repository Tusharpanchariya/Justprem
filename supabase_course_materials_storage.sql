-- ============================================================================
-- JUSTPREM – SUPABASE STORAGE SYSTEM FOR COURSE PDF MATERIALS
-- Safe, additive, idempotent migration.
-- Preserves all existing tables, buckets, course data, orders & auth.
-- Run once in Supabase Dashboard -> SQL Editor.
--
-- ROLLBACK STRATEGY (if ever needed without losing data):
-- 1) Drop policies added on storage.objects for bucket_id = 'course-materials'
-- 2) New columns on course_resources are nullable/additive and backward-compatible.
-- ============================================================================

-- ============================================================================
-- 1. CREATE PRIVATE STORAGE BUCKET: course-materials (Preserves existing buckets)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'course-materials',
  'course-materials',
  false,
  26214400,
  array['application/pdf']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = greatest(coalesce(storage.buckets.file_size_limit, 0), excluded.file_size_limit),
  allowed_mime_types = array['application/pdf'];

-- ============================================================================
-- 2. EXTEND EXISTING course_resources TABLE (Avoids duplicate tables)
-- ============================================================================
alter table public.course_resources
  add column if not exists lesson_id text references public.lessons(id) on delete cascade,
  add column if not exists resource_name text,
  add column if not exists original_file_name text,
  add column if not exists file_size bigint,
  add column if not exists resource_type text,
  add column if not exists description text,
  add column if not exists display_order integer,
  add column if not exists uploaded_by uuid references auth.users(id) on delete set null,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

-- Backfill extended metadata columns safely from existing columns
update public.course_resources
set
  resource_name = coalesce(nullif(resource_name, ''), title),
  original_file_name = coalesce(nullif(original_file_name, ''), file_name),
  file_size = coalesce(file_size, file_size_bytes, 0),
  display_order = coalesce(display_order, sort_order, 1),
  resource_type = coalesce(
    resource_type,
    case
      when lesson_id is not null and resource_kind = 'practice_sheet' then 'practice_sheet'
      when lesson_id is not null then 'lesson_pdf'
      when resource_kind = 'workbook' then 'workbook'
      when resource_kind in ('reading', 'sheet') then 'additional_material'
      else 'module_pdf'
    end
  ),
  is_published = case
    -- Mark unuploaded legacy seed placeholders as unpublished draft so students never see broken download links
    when storage_bucket = 'course-resources' and uploaded_by is null then false
    else is_published
  end;

-- Relax legacy NOT NULL / CHECK constraints on resource_kind so both module and lesson resource kinds are valid
alter table public.course_resources
  alter column resource_kind set default 'study_guide';

do $$
declare
  c_name text;
begin
  for c_name in
    select conname
    from pg_constraint
    where conrelid = 'public.course_resources'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%resource_kind%'
  loop
    execute format('alter table public.course_resources drop constraint %I', c_name);
  end loop;

  alter table public.course_resources
    add constraint course_resources_resource_kind_check
    check (
      resource_kind in (
        'study_guide',
        'workbook',
        'reading',
        'sheet',
        'notes',
        'practice_sheet',
        'exercise',
        'attachment'
      )
    );
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'course_resources_resource_type_check'
  ) then
    alter table public.course_resources
      add constraint course_resources_resource_type_check
      check (resource_type in ('module_pdf', 'lesson_pdf', 'practice_sheet', 'workbook', 'additional_material'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'course_resources_file_size_check'
  ) then
    alter table public.course_resources
      add constraint course_resources_file_size_check
      check (file_size is null or file_size >= 0);
  end if;
end $$;

create unique index if not exists idx_course_resources_bucket_path_unique
  on public.course_resources (storage_bucket, storage_path);

create index if not exists idx_course_resources_course_mod_lesson_pub
  on public.course_resources (course_id, module_id, lesson_id, is_published, display_order);

-- Keep updated_at current automatically
create or replace function public.touch_course_resources_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_course_resources_updated_at on public.course_resources;
create trigger trg_course_resources_updated_at
  before update on public.course_resources
  for each row
  execute function public.touch_course_resources_updated_at();

-- Migrate any legacy lesson_resources metadata into unified course_resources cleanly (preserving rows, marked draft until PDF uploaded)
insert into public.course_resources (
  course_id,
  module_id,
  lesson_id,
  title,
  resource_name,
  resource_kind,
  resource_type,
  file_name,
  original_file_name,
  storage_bucket,
  storage_path,
  file_size_bytes,
  file_size,
  mime_type,
  sort_order,
  display_order,
  is_published
)
select
  lr.course_id,
  l.module_id,
  lr.lesson_id,
  lr.title,
  lr.title,
  lr.resource_kind,
  case when lr.resource_kind = 'practice_sheet' then 'practice_sheet' else 'lesson_pdf' end,
  lr.file_name,
  lr.file_name,
  lr.storage_bucket,
  lr.storage_path,
  lr.file_size_bytes,
  lr.file_size_bytes,
  lr.mime_type,
  lr.sort_order,
  lr.sort_order,
  false
from public.lesson_resources lr
join public.lessons l on l.id = lr.lesson_id
where not exists (
  select 1 from public.course_resources cr
  where cr.storage_bucket = lr.storage_bucket
    and cr.storage_path = lr.storage_path
);

-- ============================================================================
-- 3. ROW-LEVEL SECURITY POLICIES ON course_resources
-- ============================================================================
alter table public.course_resources enable row level security;
revoke all on public.course_resources from anon;
grant select on public.course_resources to authenticated;
grant all on public.course_resources to service_role;

drop policy if exists "Enrolled students read module resources" on public.course_resources;
drop policy if exists "Enrolled students read published course resources" on public.course_resources;
create policy "Enrolled students read published course resources"
  on public.course_resources
  for select
  to authenticated
  using (
    is_published = true
    and public.has_active_enrollment(auth.uid(), course_id)
  );

drop policy if exists "Admins manage course resources" on public.course_resources;
create policy "Admins manage course resources"
  on public.course_resources
  for all
  to authenticated
  using (public.has_role(auth.uid(), 'admin'))
  with check (public.has_role(auth.uid(), 'admin'));

-- ============================================================================
-- 4. STORAGE RLS POLICIES FOR PRIVATE BUCKET: course-materials
-- ============================================================================
drop policy if exists "Admins can upload course materials" on storage.objects;
create policy "Admins can upload course materials"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'course-materials'
    and public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "Admins can update course materials" on storage.objects;
create policy "Admins can update course materials"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'course-materials'
    and public.has_role(auth.uid(), 'admin')
  )
  with check (
    bucket_id = 'course-materials'
    and public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "Admins can delete course materials" on storage.objects;
create policy "Admins can delete course materials"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'course-materials'
    and public.has_role(auth.uid(), 'admin')
  );

drop policy if exists "Admins and enrolled students can read course materials" on storage.objects;
create policy "Admins and enrolled students can read course materials"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'course-materials'
    and (
      public.has_role(auth.uid(), 'admin')
      or exists (
        select 1
        from public.course_resources cr
        where cr.storage_bucket = 'course-materials'
          and cr.storage_path = name
          and cr.is_published = true
          and public.has_active_enrollment(auth.uid(), cr.course_id)
      )
    )
  );
