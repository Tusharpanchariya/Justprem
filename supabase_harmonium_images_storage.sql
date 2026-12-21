-- ============================================================================
-- JUSTPREM – SUPABASE STORAGE BUCKET FOR HARMONIUM IMAGES
-- Safe, additive, idempotent migration.
-- Serves public harmonium & hero photography via Supabase Storage CDN without
-- storing heavy image binaries inside the Next.js / Vercel project bundle.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'harmonium-images',
  'harmonium-images',
  true,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = greatest(coalesce(storage.buckets.file_size_limit, 0), excluded.file_size_limit),
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

drop policy if exists "Public read access for harmonium images" on storage.objects;
create policy "Public read access for harmonium images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'harmonium-images');
