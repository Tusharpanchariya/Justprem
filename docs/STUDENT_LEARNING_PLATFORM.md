# JustPrem – 108 Harmonium Course: Student Learning Platform Architecture

## 1. Routes Overview
- `/student` — Main Learning Dashboard (Course overview card, 5 modules / 21 lessons accordion, Continue Learning, contextual Studio rail)
- `/student/courses/[courseId]/lessons/[lessonId]` — Dedicated Lesson Player (Bunny Stream tokenized playback, dynamic moving watermark, resume position, lesson & module signed PDFs, embedded quiz, mark completed, prev/next)
- `/student/studio` — Separate Practice Studio (Home, Kirtans library + Detail view, Scales & Ragas, Chords, Family Chords, Progressions, Transpose, Sound Room with Harmonium + Tanpura + Metronome + Tabla + Manjira, Practice & Quiz)
- `/student/progress` — Real database-backed completion analytics, visual module bars, quiz history, practice history, milestones
- `/student/resources` — Module-level study guides & lesson PDF links (enrolled only; short-lived signed URLs; no bulk library dump)
- `/student/pictures-and-stories` — Stories to tell before a kirtan and free museum pictures to download (enrolled only; words in `src/data/picturesAndStories`, files in `public/pictures`)
- `/student/quizzes` — Lesson & Module Knowledge Checks (`multiple_choice`, `multiple_select`, `true_false`)
- `/student/profile` — Profile photo, personal details, linked auth providers, password management
- `/student/settings` — Account, Security & Active Devices (Two-Device Limit), Appearance (`light` / `dark` / `system`), Notifications, Privacy (deletion request + statutory retention), General
- `/student/help` — Student help center

## 2. Database Migration (`supabase_student_platform.sql`)
Additive, idempotent SQL migration preserving all existing `profiles`, `user_roles`, `course_enrollments`, `coupons`, and `checkout_*` tables:
- Curriculum: `courses`, `course_modules`, `lessons`, `lesson_progress`
- Resources: `course_resources`, `lesson_resources`, `resource_download_logs`, plus private storage bucket `course-resources`
- Assessments: `quizzes`, `quiz_questions` (answer keys restricted to `service_role`), `quiz_attempts`
- Security & Preferences: `user_device_sessions`, `register_or_validate_device_session(...)` atomic RPC, `student_settings`, `notifications`
- Practice Studio: `kirtans`, `kirtan_lyrics`, `kirtan_chords`, `musical_scales`, `ragas`, `chord_library`, `chord_progressions`, `practice_exercises`, `student_favorites`, `practice_history`

## 3. Protected API Endpoints
- `GET /api/student/dashboard`
- `GET, POST /api/student/lessons/[lessonId]`
- `POST /api/student/resources/download` (returns 60-second signed Supabase Storage URL)
- `GET, POST /api/student/quizzes/[quizId]` (`GET` omits `correct_options`; `POST` scores server-side)
- `GET, POST /api/student/studio`
- `GET /api/student/progress`
- `GET, POST /api/student/devices` (enforces 2-device cap and remote revocation)
- `GET, PATCH /api/student/settings`

## 4. Two-Device Limit & Session Registry
- Uses HMAC-SHA256 signed `HttpOnly` cookie `jps_device` paired with PostgreSQL `user_device_sessions`.
- Enforced atomically via `register_or_validate_device_session` using `pg_advisory_xact_lock` per user so concurrent 3rd-device logins cannot race past 2 devices.
- Ordinary token refreshes preserve the current browser session without revoking the other valid device.

## 5. Video Protection & Browser Limitations
- **Bunny Stream (`src/lib/student/bunnyStream.ts`):** Generates expiring SHA-256 embed tokens (`BUNNY_STREAM_LIBRARY_ID` + `BUNNY_STREAM_TOKEN_KEY`, 30-minute TTL). MediaCage DRM can be enabled directly in Bunny Stream Dashboard for Widevine/FairPlay browsers.
- **Dynamic Watermark:** Renders student name, partially masked email, and unique `JP-...` code inside the player layer with periodic corner shifting.
- **Honest Browser Limitations:** Web browsers cannot guarantee blocking OS-level screenshots or external camera/screen recording software. Right-click suppression, `controlsList="nodownload"`, and print stylesheets act as reasonable commercial deterrents only. Stronger OS-level capture blocking (e.g. `FLAG_SECURE` / ScreenShield) would require native iOS/Android apps.

## 6. Localhost Preview Mode vs Production
- Controlled strictly by `isLocalhostBypassActive()` in `src/lib/student/localTestMode.ts`.
- Active **only** on `localhost` / `127.0.0.1` in development (or when `LOCAL_DEV_COURSE_BYPASS=true` locally). Never activates on production domains (`justprem.shop`).
- Can be toggled interactively in the preview banner (`Switch to Strict Auth Test`) to test login redirects, enrollment gates, and the 2-device limit locally.
