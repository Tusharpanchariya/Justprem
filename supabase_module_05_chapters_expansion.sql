-- Upgrade Module 05 ("YOUR FIRST KIRTAN") of 108 Harmonium Course to 11 chapters (5.1-5.11).
-- Preserves Module 01 (4 chapters), Module 02 (7 chapters), Module 03 (3 chapters), and Module 04 (4 chapters),
-- bringing the published course curriculum to 29 chapters total and mapping the 11 uploaded Module 05 kirtan videos 1-to-1.
-- Run in Supabase Dashboard -> SQL Editor. Safe and idempotent.

begin;

do $$
begin
  if not exists (
    select 1 from public.courses where id = 'recorded-bhakti-foundation'
  ) then
    raise exception '108 Harmonium Course (recorded-bhakti-foundation) is missing.';
  end if;

  if not exists (
    select 1 from public.course_modules
    where id = 'module-5' and course_id = 'recorded-bhakti-foundation'
  ) then
    raise exception 'Module 05 (module-5) is missing.';
  end if;
end $$;

-- 1. Create / upgrade Module 05 lessons 5.1 through 5.11 (sort_order 19..29).
insert into public.lessons (
  id,
  course_id,
  module_id,
  lesson_number,
  title,
  description,
  lesson_type,
  content_markdown,
  practice_instructions,
  duration_seconds,
  bunny_library_id,
  bunny_video_id,
  preview_video_url,
  is_preview,
  screenshot_policy,
  sort_order,
  is_published
)
values
  ('5.1',  'recorded-bhakti-foundation', 'module-5', '5.1',  'Namah Sri Vitthala',         'Kirtan chapter 1 in Module 05: learn to play and sing Namah Sri Vitthala.',         'kirtan', 'Follow the harmonium chord flow and vocal melody for Namah Sri Vitthala.',         'Practice slowly at first with steady bellows, then sing along.', 72,  '833514', '30d0a13e-8f9b-4dfc-a272-8a1c82fcf12b', null, false, 'disabled', 19, true),
  ('5.2',  'recorded-bhakti-foundation', 'module-5', '5.2',  'Mahadev Shambho',            'Kirtan chapter 2 in Module 05: learn to play and sing Mahadev Shambho.',            'kirtan', 'Follow the harmonium chord flow and vocal melody for Mahadev Shambho.',            'Practice slowly at first with steady bellows, then sing along.', 72,  '833514', '9720b2a9-fc29-49c3-b6f5-02dc8da227da', null, false, 'disabled', 20, true),
  ('5.3',  'recorded-bhakti-foundation', 'module-5', '5.3',  'Radhe Radhe Govinda',        'Kirtan chapter 3 in Module 05: learn to play and sing Radhe Radhe Govinda.',        'kirtan', 'Follow the harmonium chord flow and vocal melody for Radhe Radhe Govinda.',        'Practice slowly at first with steady bellows, then sing along.', 67,  '833514', '687fd7bd-9730-4815-944e-72a513b1e5e5', null, false, 'disabled', 21, true),
  ('5.4',  'recorded-bhakti-foundation', 'module-5', '5.4',  'Jai Maa, Jai Maa, Jai Maa',  'Kirtan chapter 4 in Module 05: learn to play and sing Jai Maa, Jai Maa, Jai Maa.',  'kirtan', 'Follow the harmonium chord flow and vocal melody for Jai Maa, Jai Maa, Jai Maa.',  'Practice slowly at first with steady bellows, then sing along.', 72,  '833514', '706b82f8-b99c-42a2-8b6a-642b04fe818d', null, false, 'disabled', 22, true),
  ('5.5',  'recorded-bhakti-foundation', 'module-5', '5.5',  'Narayani Narayani',          'Kirtan chapter 5 in Module 05: learn to play and sing Narayani Narayani.',          'kirtan', 'Follow the harmonium chord flow and vocal melody for Narayani Narayani.',          'Practice slowly at first with steady bellows, then sing along.', 115, '833514', 'ade2051a-8240-425b-8638-1a8039315091', null, false, 'disabled', 23, true),
  ('5.6',  'recorded-bhakti-foundation', 'module-5', '5.6',  'Guru Dev Guru Dev Namo',     'Kirtan chapter 6 in Module 05: learn to play and sing Guru Dev Guru Dev Namo.',     'kirtan', 'Follow the harmonium chord flow and vocal melody for Guru Dev Guru Dev Namo.',     'Practice slowly at first with steady bellows, then sing along.', 70,  '833514', 'e84fb34e-d98a-4eb9-b6f4-b7cfa1aa5a6f', null, false, 'disabled', 24, true),
  ('5.7',  'recorded-bhakti-foundation', 'module-5', '5.7',  'Om Mata Kali',               'Kirtan chapter 7 in Module 05: learn to play and sing Om Mata Kali.',               'kirtan', 'Follow the harmonium chord flow and vocal melody for Om Mata Kali.',               'Practice slowly at first with steady bellows, then sing along.', 72,  '833514', '2deba14b-fb91-48aa-ac35-8460442dbae5', null, false, 'disabled', 25, true),
  ('5.8',  'recorded-bhakti-foundation', 'module-5', '5.8',  'Ganapati Bappa Morya',       'Kirtan chapter 8 in Module 05: learn to play and sing Ganapati Bappa Morya.',       'kirtan', 'Follow the harmonium chord flow and vocal melody for Ganapati Bappa Morya.',       'Practice slowly at first with steady bellows, then sing along.', 94,  '833514', 'df64087f-0df4-47e5-9582-0a7cb465b688', null, false, 'disabled', 26, true),
  ('5.9',  'recorded-bhakti-foundation', 'module-5', '5.9',  'Sitaram, Sitaram',           'Kirtan chapter 9 in Module 05: learn to play and sing Sitaram, Sitaram.',           'kirtan', 'Follow the harmonium chord flow and vocal melody for Sitaram, Sitaram.',           'Practice slowly at first with steady bellows, then sing along.', 74,  '833514', '6ae258d8-e7ce-4d78-ba88-073ede613b13', null, false, 'disabled', 27, true),
  ('5.10', 'recorded-bhakti-foundation', 'module-5', '5.10', 'Aadi Parashakti Maa',        'Kirtan chapter 10 in Module 05: learn to play and sing Aadi Parashakti Maa.',        'kirtan', 'Follow the harmonium chord flow and vocal melody for Aadi Parashakti Maa.',        'Practice slowly at first with steady bellows, then sing along.', 74,  '833514', '693bd913-0301-43ea-96a5-1d717f08e4b9', null, false, 'disabled', 28, true),
  ('5.11', 'recorded-bhakti-foundation', 'module-5', '5.11', 'Hare Krishna',               'Kirtan chapter 11 in Module 05: learn to play and sing Hare Krishna.',               'kirtan', 'Follow the harmonium chord flow and vocal melody for Hare Krishna.',               'Practice slowly at first with steady bellows, then sing along.', 127, '833514', '7de15537-de73-4e53-b5db-33dc5fc7f5bf', null, false, 'disabled', 29, true)
on conflict (id) do update
set
  course_id = excluded.course_id,
  module_id = excluded.module_id,
  lesson_number = excluded.lesson_number,
  title = excluded.title,
  description = excluded.description,
  lesson_type = excluded.lesson_type,
  content_markdown = excluded.content_markdown,
  practice_instructions = excluded.practice_instructions,
  duration_seconds = excluded.duration_seconds,
  bunny_library_id = excluded.bunny_library_id,
  bunny_video_id = excluded.bunny_video_id,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published,
  updated_at = timezone('utc', now());

-- 2. Re-link each already-uploaded Module 05 Bunny video row in course_videos
--    from lesson_id = '5.2' to its own chapter (5.1-5.11) and publish it.
update public.course_videos
set
  lesson_id = case bunny_video_id
    when '30d0a13e-8f9b-4dfc-a272-8a1c82fcf12b' then '5.1'
    when '9720b2a9-fc29-49c3-b6f5-02dc8da227da' then '5.2'
    when '687fd7bd-9730-4815-944e-72a513b1e5e5' then '5.3'
    when '706b82f8-b99c-42a2-8b6a-642b04fe818d' then '5.4'
    when 'ade2051a-8240-425b-8638-1a8039315091' then '5.5'
    when 'e84fb34e-d98a-4eb9-b6f4-b7cfa1aa5a6f' then '5.6'
    when '2deba14b-fb91-48aa-ac35-8460442dbae5' then '5.7'
    when 'df64087f-0df4-47e5-9582-0a7cb465b688' then '5.8'
    when '6ae258d8-e7ce-4d78-ba88-073ede613b13' then '5.9'
    when '693bd913-0301-43ea-96a5-1d717f08e4b9' then '5.10'
    when '7de15537-de73-4e53-b5db-33dc5fc7f5bf' then '5.11'
    else lesson_id
  end,
  display_order = 1,
  is_published = true,
  updated_at = timezone('utc', now())
where course_id = 'recorded-bhakti-foundation'
  and module_id = 'module-5'
  and bunny_video_id in (
    '30d0a13e-8f9b-4dfc-a272-8a1c82fcf12b',
    '9720b2a9-fc29-49c3-b6f5-02dc8da227da',
    '687fd7bd-9730-4815-944e-72a513b1e5e5',
    '706b82f8-b99c-42a2-8b6a-642b04fe818d',
    'ade2051a-8240-425b-8638-1a8039315091',
    'e84fb34e-d98a-4eb9-b6f4-b7cfa1aa5a6f',
    '2deba14b-fb91-48aa-ac35-8460442dbae5',
    'df64087f-0df4-47e5-9582-0a7cb465b688',
    '6ae258d8-e7ce-4d78-ba88-073ede613b13',
    '693bd913-0301-43ea-96a5-1d717f08e4b9',
    '7de15537-de73-4e53-b5db-33dc5fc7f5bf'
  );

-- 3. Update total_lessons on the course record (4 + 7 + 3 + 4 + 11 = 29).
update public.courses
set
  total_lessons = (
    select count(*)::integer
    from public.lessons
    where course_id = 'recorded-bhakti-foundation'
      and is_published = true
  ),
  updated_at = timezone('utc', now())
where id = 'recorded-bhakti-foundation';

commit;
