-- ============================================================================
-- JUSTPREM – MY LIBRARY: ACCESS FOR THE WEBSITE'S SERVER
-- Run in Supabase Dashboard -> SQL Editor, after supabase_student_library.sql
-- and supabase_sound_of_devotion_part_2.sql. Safe to run again.
--
-- Since 30 October 2026 Supabase no longer opens new tables to its API by itself.
-- supabase_student_library.sql never asked for that access, so the website could
-- not read the Library tables. This file only adds access. It changes no data.
-- ============================================================================
begin;

-- 1. The website's server reads and writes the Library for the signed-in student.
grant select, insert, update, delete on
  public.student_library_songs,
  public.student_library_setlists,
  public.student_library_setlist_items
to service_role;

-- 2. Visitors who are not signed in have nothing to do here.
revoke all on
  public.student_library_songs,
  public.student_library_setlists,
  public.student_library_setlist_items
from anon;

-- 3. A playlist also holds YouTube and Spotify links, which have no song. The old rule asked for a song every time.
drop policy if exists "Students manage own library setlist items" on public.student_library_setlist_items;
create policy "Students manage own library setlist items"
  on public.student_library_setlist_items for all to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.student_library_setlists s
      where s.id = setlist_id and s.user_id = auth.uid()
    )
    and (
      song_id is null
      or exists (
        select 1 from public.student_library_songs s
        where s.id = song_id and s.user_id = auth.uid()
      )
    )
  );

commit;

-- Tell the API about the change at once.
notify pgrst, 'reload schema';
