# Student offline video downloads

Offline videos are fetched directly from Bunny's Pull Zone and encrypted into browser OPFS storage. The Next.js server authorizes the student and issues a short-lived, path-scoped URL; it does not proxy video bytes. Supabase stores no duplicate video files and no migration is required.

## Bunny configuration

Set these server-only values in local/Vercel environments:

- `BUNNY_STREAM_CDN_HOSTNAME`: the Bunny Pull Zone hostname used by the Stream library.
- `BUNNY_STREAM_CDN_TOKEN_KEY`: the Pull Zone **Token Authentication Key** from its Security settings. This is separate from `BUNNY_STREAM_TOKEN_KEY`, which signs iframe playback.

Enable MP4 fallback for course videos so Bunny publishes the `play_360p.mp4` rendition. Configure Pull Zone CORS to allow the JustPrem site origins (production and any preview domain used for testing). The browser downloads from Bunny directly; missing CORS headers or an unavailable 360p rendition produces a clear download error.

Never prefix the CDN token key with `NEXT_PUBLIC_` or send it to the browser. Redeploy after adding it to Vercel.

## Student behavior and limits

- Only an authenticated, enrolled student can request a URL for a published, ready lesson video.
- The browser saves encrypted 4 MiB chunks in OPFS and keeps the non-extractable AES-GCM key in IndexedDB for that browser profile.
- The profile's Offline Downloads page lists local copies. The service worker caches a small offline library shell; students must open the site online once before navigating to the library offline.
- Playback decrypts the file into temporary OPFS space, then removes that temporary file when playback closes. Plan for roughly twice the video size to be available during preparation/playback.
- Copies are device/browser-specific. Clearing site data, changing browser profiles, or using another device removes access to those copies. Encryption at rest is not DRM: someone with control of an unlocked device/browser can inspect or copy media while it is being played.

No Supabase bucket, database migration, or video proxy is used for this feature.
