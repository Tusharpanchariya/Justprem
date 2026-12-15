-- ============================================================================
-- JUSTPREM – COURSE PDF MATERIALS (MODULES 02, 03, 04 & 05 — NO PDF FOR MODULE 01)
-- Private bucket: course-materials (PDFs served via short-lived signed URLs)
-- Prevents large PDFs from putting storage/bundle load on Next.js / Vercel.
-- Run in Supabase Dashboard -> SQL Editor (safe and idempotent).
-- ============================================================================

begin;

-- 1. Ensure private PDF storage bucket exists (25 MB per PDF, application/pdf only)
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

-- 2. Remove any earlier Module 01 assignments & unpublish legacy un-uploaded placeholders
delete from public.course_resources
where storage_bucket = 'course-materials'
  and storage_path in (
    '108-harmonium/module-01/lesson-1-3/justprem-bhakti-yoga.pdf',
    '108-harmonium/module-01/lesson-1-4/just-prem-nada-yoga.pdf',
    '108-harmonium/module-01/module-resources/sound-of-devotion-module-1-kirtan-section.pdf'
  );

update public.course_resources
set is_published = false
where course_id = 'recorded-bhakti-foundation'
  and (module_id = 'module-1' or storage_bucket = 'course-resources');

update public.lesson_resources
set is_published = false
where course_id = 'recorded-bhakti-foundation';

-- 3. Register / publish the 4 PDFs for Modules 02, 03, 04, and 05
insert into public.course_resources (
  course_id,
  module_id,
  lesson_id,
  title,
  resource_name,
  file_name,
  original_file_name,
  storage_bucket,
  storage_path,
  mime_type,
  file_size_bytes,
  file_size,
  resource_kind,
  resource_type,
  description,
  sort_order,
  display_order,
  is_published
)
values
  (
    'recorded-bhakti-foundation',
    'module-2',
    null,
    'Module 02 Study Guide: Bhakti Yoga — The Yoga of Love',
    'Module 02 Study Guide: Bhakti Yoga — The Yoga of Love',
    'JustPrem_Bhakti_Yoga.pdf',
    'JustPrem_Bhakti_Yoga.pdf',
    'course-materials',
    '108-harmonium/module-02/module-resources/justprem-bhakti-yoga.pdf',
    'application/pdf',
    1682824,
    1682824,
    'study_guide',
    'module_pdf',
    'Devotional foundation study guide accompanying Module 02 (Meet Your Harmonium).',
    1,
    1,
    true
  ),
  (
    'recorded-bhakti-foundation',
    'module-3',
    null,
    'Module 03 Study Guide: Nada Yoga — Sound of Devotion',
    'Module 03 Study Guide: Nada Yoga — Sound of Devotion',
    'Just_Prem_Nada_Yoga.pdf',
    'Just_Prem_Nada_Yoga.pdf',
    'course-materials',
    '108-harmonium/module-03/module-resources/just-prem-nada-yoga.pdf',
    'application/pdf',
    371347,
    371347,
    'study_guide',
    'module_pdf',
    'Sacred sound and vocal resonance guide accompanying Module 03 (Find Your Voice).',
    1,
    1,
    true
  ),
  (
    'recorded-bhakti-foundation',
    'module-4',
    null,
    'Module 04 Workbook: JustPrem Chord Colours (Student Edition)',
    'Module 04 Workbook: JustPrem Chord Colours (Student Edition)',
    'Just_Prem_Chord_Colours_Student_Edition.pdf',
    'Just_Prem_Chord_Colours_Student_Edition.pdf',
    'course-materials',
    '108-harmonium/module-04/module-resources/just-prem-chord-colours-student-edition.pdf',
    'application/pdf',
    835802,
    835802,
    'workbook',
    'workbook',
    'Visual chord colour reference covering major, minor, and chord family shapes in Module 04.',
    1,
    1,
    true
  ),
  (
    'recorded-bhakti-foundation',
    'module-5',
    null,
    'Module 05 Workbook: Sound of Devotion — Kirtan Section',
    'Module 05 Workbook: Sound of Devotion — Kirtan Section',
    'Sound_of_Devotion_Module_1_Kirtan_Section.pdf',
    'Sound_of_Devotion_Module_1_Kirtan_Section.pdf',
    'course-materials',
    '108-harmonium/module-05/module-resources/sound-of-devotion-module-1-kirtan-section.pdf',
    'application/pdf',
    8747833,
    8747833,
    'workbook',
    'workbook',
    'Kirtan songbook, lyrics, and chord accompaniment workbook for Module 05 (Your First Kirtan).',
    1,
    1,
    true
  )
on conflict (storage_bucket, storage_path) do update
set
  course_id = excluded.course_id,
  module_id = excluded.module_id,
  lesson_id = excluded.lesson_id,
  title = excluded.title,
  resource_name = excluded.resource_name,
  file_name = excluded.file_name,
  original_file_name = excluded.original_file_name,
  file_size_bytes = excluded.file_size_bytes,
  file_size = excluded.file_size,
  resource_kind = excluded.resource_kind,
  resource_type = excluded.resource_type,
  description = excluded.description,
  sort_order = excluded.sort_order,
  display_order = excluded.display_order,
  is_published = true,
  updated_at = timezone('utc', now());

commit;
