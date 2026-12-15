# JustPrem — Bunny Stream Video Infrastructure Setup Guide

This guide documents the complete architecture, Bunny.net dashboard configuration, Supabase SQL migration, direct resumable TUS uploads, tokenized playback security, webhook processing, and Lesson 1.1 migration steps.

---

## 1. Architecture Overview

```text
Admin Browser (/admin/videos)
   ├── POST /api/admin/videos/init ──▶ Next.js Server ──▶ Bunny Stream Create Video API + SHA-256 TUS Signature
   │                                                          └── Inserts metadata row in PostgreSQL (course_videos)
   └── Direct TUS 1.0.0 Chunked Transfer (5 MB slices) ─────────▶ https://video.bunnycdn.com/tusupload
                                                                      └── Bunny Encoding / Adaptive HLS / CDN
Bunny Stream Webhook ──▶ POST /api/webhooks/bunny-stream (HMAC-SHA256 X-BunnyStream-Signature)
                             └── Updates course_videos (ready / failed / duration / thumbnail / lessons)

Student Browser (/student/courses/[courseId]/lessons/[lessonId])
   └── Authenticated & Enrolled Request ──▶ Server generates short-lived Embed View Token (SHA-256 + expires)
                                               └── Lazy iframe.mediadelivery.net playback + Player.js progress tracking
```

Key design guarantees:
- **Zero video binaries in Vercel / Supabase / PostgreSQL:** Multi-GB transfers stream directly from the admin browser to `https://video.bunnycdn.com/tusupload`.
- **Bundle exclusions:** `.vercelignore` and `outputFileTracingExcludes` in `next.config.ts` exclude `./course/**/*` so local MP4 backups never enter Vercel deployments.
- **Zero leaked credentials:** `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY`, and `BUNNY_STREAM_WEBHOOK_SECRET` stay strictly server-side.

---

## 2. Manual Setup Required in Bunny.net Dashboard

### Step A — Create a Dedicated Video Library
1. Sign in to **Bunny.net Dashboard -> Stream -> Add Video Library**.
2. Name it e.g. **`JustPrem Courses`** and select primary + replication storage regions closest to your students (e.g., Europe / India / North America).
3. Note your **Video Library ID** (numeric string) -> maps to `BUNNY_STREAM_LIBRARY_ID`.

### Step B — Copy API & CDN Keys
Inside **Stream -> JustPrem Courses -> API**:
1. Copy **API Key** (Library Read/Write API Key) -> maps to `BUNNY_STREAM_API_KEY`.
2. Copy **Read-Only API Key** -> maps to `BUNNY_STREAM_WEBHOOK_SECRET` (Bunny uses your library Read-Only API key to sign `X-BunnyStream-Signature`).
3. Copy **CDN Hostname** (e.g., `vz-xxxxxxxx-xxx.b-cdn.net`) -> maps to `BUNNY_STREAM_CDN_HOSTNAME`.

### Step C — Enable Secure Playback Security
Inside **Stream -> JustPrem Courses -> Security**:
1. Enable **Embed View Token Authentication** -> copy the **Token Authentication Key** -> maps to `BUNNY_STREAM_TOKEN_KEY`.
2. Enable **Allowed Domains** (add `justprem.shop`, `www.justprem.shop`, and `localhost` for local testing).
3. Keep **Direct URL File Access** / **MP4 Fallback** disabled if you want to prevent raw file downloads.
4. *(Optional)* Enable **MediaCage Basic DRM** / Widevine+FairPlay if required by your plan.

### Step D — Configure Webhook Notifications
Inside **Stream -> JustPrem Courses -> Notifications / Webhooks**:
1. Set Webhook URL to:
   ```text
   https://your-production-domain.com/api/webhooks/bunny-stream
   ```
2. Verify `BUNNY_STREAM_WEBHOOK_SECRET` matches the library **Read-Only API Key**.
3. If webhooks cannot reach localhost during development, use the **Sync Status** button inside `/admin/videos` (or automatic status sync while processing).

---

## 3. Environment Variables (`.env.local` & Hosting)

Add these server-only variables (never prefix with `NEXT_PUBLIC_`):

```env
BUNNY_STREAM_LIBRARY_ID=your_numeric_library_id
BUNNY_STREAM_API_KEY=your_library_read_write_api_key
BUNNY_STREAM_TOKEN_KEY=your_embed_view_token_security_key
BUNNY_STREAM_CDN_HOSTNAME=vz-xxxxxxxx-xxx.b-cdn.net
BUNNY_STREAM_WEBHOOK_SECRET=your_library_read_only_api_key
BUNNY_VIDEO_TOKEN_TTL_SECONDS=1800
```

---

## 4. Database Migration (`supabase_course_videos.sql`)

Run [supabase_course_videos.sql](./supabase_course_videos.sql) once in **Supabase Dashboard -> SQL Editor**.

This creates:
- `public.course_videos`: Stores course/module/lesson relationships, `bunny_library_id`, `bunny_collection_id`, `bunny_video_id`, title, original filename, duration, size, thumbnail URL, non-tokenized base playback URL, upload/processing state (`pending | uploading | uploaded | processing | ready | failed`), `encode_progress`, `is_published`, `replaces_video_id` for staged replacement, and `uploaded_by`.
- `public.bunny_webhook_events`: Deduplicates webhook deliveries idempotently by `EventId`.
- Strict RLS policies ensuring unauthenticated visitors (`anon`) have no direct table access, enrolled students only see `is_published = true` AND `processing_status = 'ready'` rows, and admins manage all records.

---

## 5. Admin Video Upload & Safe Replacement (`/admin/videos`)

1. Sign in with an admin account (`aka4tushar@gmail.com`) or enter `ADMIN_ACCESS_TOKEN`.
2. Select **Course -> Module -> Lesson**, enter **Video Title** & optional **Description**, and drop a `.mp4`, `.mov`, `.m4v`, `.webm`, or `.mkv` file.
3. Uploads stream in **5 MB TUS chunks** directly to Bunny Stream with retry recovery, pause/resume across interruptions, and duplicate-upload protection.
4. **Safe Video Replacement:** Clicking **Replace Video** uploads and processes the new video as a staged replacement while keeping the existing student video live. Only after the new video reaches `Ready`, previewing and clicking **Activate Replacement & Delete Old** swaps the live lesson video and deletes the previous Bunny asset.

---

## 6. Migrating Existing Local Videos (`Chapter 1` – `Chapter 4`)

Your local files in `course/chapter1/` (`Chapter 1 - Module 1.mp4`, etc.) can be migrated once Bunny credentials and `supabase_course_videos.sql` are configured:

```bash
# Preview migration targets without uploading
node scripts/migrate-local-videos-to-bunny.mjs --dry-run

# Upload Lesson 1.1 (Chapter 1 - Module 1.mp4) and link to Lesson 1.1
node scripts/migrate-local-videos-to-bunny.mjs

# Optional: migrate Chapters 1..4 -> Lessons 1.1..1.4
node scripts/migrate-local-videos-to-bunny.mjs --all
```

Keep local MP4 files untouched until you have verified Bunny Stream playback, seeking, and progress resume on Lesson 1.1 in `/student/courses/recorded-bhakti-foundation/lessons/1.1`.

---

## 7. Production Deployment Checklist

- [ ] `supabase_course_videos.sql` executed in Supabase SQL Editor.
- [ ] All 5 `BUNNY_STREAM_*` variables configured in Vercel / production host (never `NEXT_PUBLIC_*`).
- [ ] **Embed View Token Authentication** + **Allowed Domains** enabled in Bunny Stream Security.
- [ ] Webhook configured at `https://<domain>/api/webhooks/bunny-stream`.
- [ ] Lesson 1.1 migrated via `/admin/videos` or `migrate-local-videos-to-bunny.mjs` and verified ready.
- [ ] `./course/` excluded via `.vercelignore` and `next.config.ts` `outputFileTracingExcludes`.

---

## 8. Troubleshooting

- **403 Forbidden on Embed Iframe:** Confirm **Embed View Token Authentication** key matches `BUNNY_STREAM_TOKEN_KEY` (not the Library API Key), system clock is synced, and `Allowed Domains` includes your hostname (`localhost` in dev).
- **401 on TUS Upload:** Confirm `BUNNY_STREAM_API_KEY` is the Library Read/Write API Key (not account-wide API key) and `BUNNY_STREAM_LIBRARY_ID` is numeric.
- **Video stuck in `Processing` locally:** Localhost cannot receive public webhooks from Bunny; click **Sync Status** on `/admin/videos`.
- **401 on Webhook POST:** Verify `BUNNY_STREAM_WEBHOOK_SECRET` equals the library's **Read-Only API Key**.
