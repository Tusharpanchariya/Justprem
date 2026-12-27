# Saved lessons

Students mark a lesson with the bookmark and find it again under Saved lessons (`/student/saved`). Lessons play only inside the website; there is no video download.

- `src/lib/student/savedLessons.ts` keeps the marks, and turns lessons that an earlier version stored on the device into marks before removing those copies.
- `src/app/api/student/saved-lessons/route.ts` stores them in `student_favorites` with the type `lesson` (needs `supabase_level_1_launch.sql`).
- `public/student-sw.js` only removes the earlier version from browsers that still have it.
