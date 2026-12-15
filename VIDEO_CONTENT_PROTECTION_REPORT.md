# JustPrem — Video Content Protection & DRM Technical Report

## 1. Current Bunny Stream Protection Audit (Library `833514`)

Verified directly against live Bunny Stream API and embed responses:

| Protection Layer | Status on Library `833514` | Technical Behavior |
| --- | --- | --- |
| **Embed View Token Authentication** | **Active (`BUNNY_STREAM_TOKEN_KEY`)** | Every embed URL requires `sha256_hex(tokenKey + videoId + expiresUnix)`. Unsigned or expired URLs receive HTTP `403`. |
| **Short-Lived Playback Tokens** | **Active (`900s` / 15m default)** | Tokens expire automatically and renew seamlessly in the background 60s before expiry. |
| **Allowed Domains (Referrer Lock)** | **Active (`justprem.shop`)** | Embedded playback from unauthorized external domains is rejected with HTTP `403`. |
| **MP4 Fallback (`hasMP4Fallback`)** | **Currently Enabled (`true` on Bunny)** | Bunny generated `play_720p.mp4` fallback files. **Action:** Disable MP4 Fallback inside Bunny Security settings before enabling MediaCage DRM. |
| **MediaCage Basic DRM (Clear-Key)** | **Available Free (Not Yet Enabled)** | Stops browser downloader extensions inside Bunny's player once MP4 Fallback is disabled and Basic DRM is toggled ON in Bunny Dashboard. Does **not** block OS screen recording. |
| **MediaCage Enterprise Multi-DRM** | **Requires Paid Upgrade (`$99/mo + license fees`)** | Required for hardware-backed **Google Widevine**, **Apple FairPlay**, and **Microsoft PlayReady** capture protection. |

---

## 2. Implemented Content Protection Controls (Codebase)

1. **Server-Side Enrollment & Authorization Guard ([playback/route.ts](src/app/api/student/lessons/[lessonId]/playback/route.ts)):**
   - Verifies student authentication, active device session (`jps_device` HMAC cookie), active course enrollment (or explicit free preview flag), and `is_published = true` + `processing_status = 'ready'`.
   - Never exposes `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_TOKEN_KEY`, or `BUNNY_STREAM_WEBHOOK_SECRET` to browser JavaScript.
   - Removed unnecessary internal `bunnyVideoId` fields from client player props.
2. **Anti-Sharing & Simultaneous Playback Protection ([playbackSecurity.ts](src/lib/video/playbackSecurity.ts), [supabase_video_protection.sql](supabase_video_protection.sql)):**
   - Configurable maximum active devices (`STUDENT_MAX_ACTIVE_DEVICES`, default `2`) enforced atomically in PostgreSQL via `register_or_validate_device_session` advisory locks.
   - **Simultaneous Stream Detection:** Video player emits `30s` heartbeats; if two different device sessions attempt playback within a `90s` overlap window, `409 CONCURRENT_PLAYBACK_DETECTED` pauses the new stream and offers one-click **Stop Other Stream & Play Here** takeover so legitimate students switching devices are never permanently locked out.
   - **Unusual Access Pattern Auditing:** Rapid token bursts (`>= 20` token requests in `10m`) or hopping across `>= 3` distinct `/24` IP networks in `10m` are logged to `public.video_security_events` and surfaced in `/student/settings`.
3. **Anti-Crop Dynamic Video Watermark ([DynamicVideoWatermark.tsx](src/components/student/DynamicVideoWatermark.tsx)):**
   - Displays masked email (`a****@gmail.com`), student account code (`JP-...`), and live UTC timestamp (`YYYY-MM-DD HH:mm UTC`).
   - Moves smoothly across 8 perimeter/center-edge positions every 10s plus a faint diagonal inner watermark so simple edge cropping cannot remove buyer attribution.
   - Preserved inside **Protected Fullscreen** (`stageRef.requestFullscreen()`) as well as inline desktop, tablet, and mobile views.
4. **Player Security Without Breaking UX ([BunnyLessonPlayer.tsx](src/components/student/BunnyLessonPlayer.tsx), [LessonPlayerClient.tsx](src/components/student/LessonPlayerClient.tsx)):**
   - Keeps pause, seek, playback speed, captions/quality, accessibility, and mobile fullscreen working.
   - Disables right-click context menu & print (`@media print` hides `.jp-protected-lesson`), and includes `allow="encrypted-media"` on the iframe so Widevine/FairPlay/PlayReady EME works automatically once Enterprise DRM is enabled.

---

## 3. Additional DRM Providers / Paid Add-Ons Required for Black-Screen Capture Blocking

Web JavaScript cannot force OS screenshot or screen-recording tools to output black frames. True black-screen capture resistance requires **hardware-backed Multi-DRM (Widevine / FairPlay / PlayReady)** so video frames are decrypted inside the OS/GPU **Protected Media Path (PMP / CDM)** rather than CPU browser memory:

1. **Option A — Bunny Stream MediaCage Enterprise DRM (Recommended if staying on Bunny):**
   - **$99/month base** per library + **$0.003–$0.005 per DRM license** (plus existing Bunny storage/egress).
   - Provides native **Widevine** (Chrome/Edge/Android) + **FairPlay** (Safari macOS/iOS/iPadOS) + **PlayReady** (Edge/Windows).
   - Enable directly in **Bunny Dashboard -> Stream -> Library 833514 -> Security -> MediaCage Enterprise DRM**, set `BUNNY_DRM_MODE=enterprise_mediacage`, and no code rewrite is required because our iframe already includes `allow="encrypted-media"`.
2. **Option B — VdoCipher (Alternative Managed LMS DRM + Dynamic Burned-In Watermark):**
   - Built specifically for paid course platforms; bundles Widevine + FairPlay DRM, dynamic anti-crop email/IP watermarking, and LMS SDKs (~$149+/month depending on bandwidth/mins).
3. **Option C — Mux / Bitmovin / AWS MediaConvert + EZDRM / PallyCon:**
   - Modular multi-DRM licensing for large custom OTT platforms using Shaka Player / Video.js EME (~$100–$300+/month minimum).

---

## 4. Browser & Device Capability Matrix (Honest Technical Reality)

| Platform & Browser | Playback & Adaptive HLS | Dynamic Watermark | Token Auth & Anti-Sharing | Screenshot / Screen-Record Blackout |
| --- | --- | --- | --- | --- |
| **Chrome on Windows** | Full support (`1080p` adaptive) | Supported (inline + Protected Fullscreen) | Full support | **Not guaranteed without Enterprise Widevine L1 + MediaFoundation hardware PMP** (software L3 / desktop screen capture tools can capture frames unless hardware path enforced) |
| **Edge on Windows** | Full support (`1080p` adaptive) | Supported (inline + Protected Fullscreen) | Full support | **Supported with PlayReady hardware DRM + HDCP** (requires Enterprise DRM; `none`/`basic` cannot block Win+Shift+S or OBS) |
| **Safari on macOS** | Full support | Supported | Full support | **Supported with Apple FairPlay Enterprise DRM** (requires Enterprise DRM add-on) |
| **Safari on iPhone / iPad** | Full support | Supported (inline; native iOS video fullscreen overlays system player unless inline fullscreen used) | Full support | **Supported with Apple FairPlay Enterprise DRM** (iOS screenshots/screen recording turn black under FairPlay) |
| **Chrome on Android** | Full support | Supported | Full support | **Supported on Widevine L1 devices with Enterprise DRM** |

---

## 5. Remaining Technical Limitations (Even With Enterprise DRM)

1. **No platform can defeat an external camera** filming a screen — this is why the moving **anti-crop Dynamic Watermark** (`email + student ID + timestamp`) is essential forensic deterrence.
2. **Bunny Stream native video-player fullscreen button:** Browser `iframe` fullscreen elevates the iframe's internal document above parent DOM overlays. Students using the **Protected Fullscreen** button on the course frame retain the watermark in fullscreen; for burned-in server-side watermarking regardless of fullscreen mode, upload a subtle brand watermark under **Bunny Dashboard -> Library -> Player/Watermark**.
3. **Desktop OS capture:** Without **MediaCage Enterprise DRM** (`$99/mo + licenses`), free Bunny Token Auth + MediaCage Basic DRM prevents unauthorized downloads/ripping and URL sharing, **not** OS screenshots or screen capture software.
