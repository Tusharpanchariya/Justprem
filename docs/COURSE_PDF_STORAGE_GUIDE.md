# JustPrem — Course PDF Storage Guide (`course-materials`)

This guide explains how course PDF materials are stored in private Supabase Storage, linked in PostgreSQL, managed via `/admin/resources`, and served securely to enrolled students.

---

## 1. Storage Architecture

- **Private Bucket:** `course-materials` (`public = false`, `25 MB` max by default, `application/pdf` only).
- **Structured Hierarchy:**
  - `108-harmonium/module-01/module-resources/<timestamp>-<uuid>-<sanitized-name>.pdf`
  - `108-harmonium/module-01/lesson-1-1/<timestamp>-<uuid>-<sanitized-name>.pdf`
  - ...across `module-01` .. `module-05` and lessons `1-1` .. `5-3`.
- **No Binary Data in PostgreSQL:** PostgreSQL (`public.course_resources`) stores metadata only (`course_id`, `module_id`, `lesson_id`, `resource_name`, `original_file_name`, `storage_bucket`, `storage_path`, `mime_type`, `file_size`, `resource_type`, `description`, `display_order`, `is_published`, `uploaded_by`, timestamps).
- **No Public URLs / No Long-Lived URLs Stored in DB:** Student PDF access goes through `POST /api/student/resources/download`, which verifies active authentication + course enrollment + published resource ownership and issues a short-lived signed URL (`COURSE_PDF_SIGNED_TTL_SECONDS`, default `120s`).

---

## 2. Database Migration

Execute `supabase_course_materials_storage.sql` in **Supabase Dashboard -> SQL Editor**.

What it does safely & idempotently:
1. Creates/updates private bucket `course-materials` in `storage.buckets`.
2. Extends existing `public.course_resources` (`TEXT` keys matching `courses`, `course_modules`, `lessons`) with `lesson_id`, `resource_name`, `original_file_name`, `mime_type`, `file_size`, `resource_type`, `description`, `display_order`, `uploaded_by`, `updated_at`.
3. Migrates any rows from `public.lesson_resources` into `course_resources` without duplicating rows.
4. Marks legacy unuploaded seed placeholders (`course-resources`) as `is_published = false` instead of deleting data.
5. Enforces strict RLS on `public.course_resources` and `storage.objects` (`course-materials` bucket).

---

## 3. Environment Configuration

Add to `.env.local` / hosting environment:

- `SUPABASE_SECRET_KEY`: Server-only Supabase secret key (never exposed to browser).
- `ADMIN_ACCESS_TOKEN`: Admin API / `/admin/resources` unlock secret (or assign `role = 'admin'` in `public.user_roles`).
- `COURSE_PDF_MAX_SIZE_MB`: Upload size cap in MB (default `25`).
- `COURSE_PDF_SIGNED_TTL_SECONDS`: Signed preview/download URL TTL in seconds (default `120`, clamped `30..900`).

---

## 4. Admin Upload & Management Workflow

1. Visit `/admin/resources` (unlock via `ADMIN_ACCESS_TOKEN` or sign in as an `admin` user in `user_roles`).
2. Select **Course -> Module -> Optional Lesson** (leave Lesson blank for module-level PDFs).
3. Enter **Title**, choose **Resource Type**, add optional **Description**, and drop a `.pdf` file.
4. Upload runs atomically: uploads to `course-materials/...`, inserts `course_resources`, and removes the Storage object automatically if DB insertion fails.
5. Manage existing files: **Preview** (signed URL), **Publish / Unpublish**, **Edit**, **Replace PDF** (uploads new object -> updates DB -> deletes old object), or **Delete** (deletes DB row + storage object).
