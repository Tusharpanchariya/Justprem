# Sound of Devotion · Part 2 implementation audit

Scope covers the 27-page Changes Part 2 PDF and 59-page Kirtans Lotus PDF, compared with baseline bacd123. The status below describes the repository. It does not certify a deployment.

| Changes pages | Baseline findings | Work and remaining verification |
| --- | --- | --- |
| 1–2 | Design and existing shell in place. Part 2 supersedes the earlier lesson order and library policy. | Kept the visual shell, lesson identities and existing arrangements. |
| 3–4 | Public Level 1 and Level 2 routes, preview, dated launch pricing, checkout, enrolment, provider webhooks, refunds, harmonium grant and paid-order recovery exist. | Retained. No real transactions, Instagram browser, webhook replay, refund or historical grants run. Verify failed and interrupted payments in staging. |
| 5 | Welcome templates, banners, personal expiring links and sign-in route present. | Retained. Inbox placement, Gmail, iPhone and seven-day expiry require live verification. |
| 6–7 | Students and Codes pages, protected APIs, bulk grant, resend, removal, devices, code usage, limits and SQL seed present. | Retained. Test actual admin and student roles, external buyer list, Google login and concurrent redemption on staging. |
| 8–10 | Menu links existed without Notebook or Ask pages. Account themes, devices, support, expiring video URLs and old harmonium redirects existed. | Connected the missing routes. Confirm real device refusal, cross-device preferences, domain routing and email delivery. |
| 11–12 | Primary title, key, stable ID and PDF mappings already match. One spelling variant remained in practice examples. Numbered book covers had ambiguous upload detection. | Corrected examples and cover recognition. Derived 11 correctly numbered PDFs from the supplied Lotus book. Unchanged lesson IDs preserve video, progress and thumbnail associations. Production files and media contents need comparison. |
| 13 | Server progress and lesson ordering existed. Flooring the threshold could unlock early. | Count unique in-bounds seconds and round the 90% threshold up. Connect completion prompts to notes, reflection and practice. Check real playback with provider assets. |
| 14–15 | Guide, former-name search, chord movement, library saving, lesson and PDF links, Level 2 invitation, preparation state and admin content support exist. | Verified all eleven Guide headings and chord button changes. Level 2 materials must be provided separately. |
| 16–17 | Library, custom songs, arrangements, pins, playlist links, requests and teacher response handlers exist. | Preserved. Exercise a private storage upload and mail delivery in staging. |
| 18–19 | Database structures existed. Lesson tabs, pages and teacher inbox missing. | Added scoped notes, autosave with edit checks, seeking, search, PDF export, explicit sharing, questions, heart counts, reflection, moderation, replies and email requests. Test two real user accounts and two devices. |
| 20 | Public form attempted immediate anonymous publication despite revoked insert privileges. No course moderation flow. | Server-side pending submission, editable course review, consent, moderation, responses, three featured slots, rating markup, filters and prompts. Existing untagged public reviews are treated as harmonium reviews. Check historical categorisation before release. |
| 21–24 | Gift redemption, order and settings infrastructure existed. Completion, rewards, submission, certificate and management flows were absent. | Added server awards, practice closure, student uploads, recording controls, private listening, repeat submissions, teacher approval, gift ledger, reminders and PDF/PNG certificate controls. Five-minute length is checked in the browser and validated as submitted metadata, not independently decoded by the server. The certificate uses the existing lotus, local fonts and two signature areas rendered from the supplied example. The original editable template was unavailable. |
| 25 | Private PDF handlers, module lists, book entitlements and offers present. | Both book originals, full study book and Modules 1–4 originals were unavailable locally. Phone optimisation and visual comparison remain open. The project explicitly disables the 6% PayPal surcharge pending confirmation. No payment fee was changed. |
| 26 | Runner and publish function existed, admin editor and immediate feedback missing. | Added draft, preview, edit, reorder, publish, source and lesson links, per-question checking, retries and best scores. Test against real quiz data and historical attempts. |
| 27 | Acceptance checklist includes live systems. | Local checks below. No payment, account, production storage, database or email was changed. |

## Release sequence

1. Confirm the existing migration prerequisites in `supabase_sound_of_devotion_part_2.sql`. Apply it if missing, then `supabase_academy_completion.sql` in a staging database. The latter creates award triggers and backfills completed lesson awards. It restricts direct client writes to enrolment, progress and quiz attempts. Check other clients before promoting.
2. Configure Supabase, the existing mail and payment providers, video provider, admin roles, and a private `CRON_SECRET`. The reminder endpoint is scheduled daily at 07:00 UTC. Verify delivery before enabling production reminders.
3. The 11 staged files are in the git-ignored folder `Course meterials/Module 5 - Lotus`. Keep them private. The existing upload script recognised all 11 in a dry run. Compare storage before uploading to avoid overwriting an existing private version. Supply the original lesson and book folders separately.
4. Verify the PDF page 27 acceptance checklist with staging accounts, including delivery, third-device denial, private access, guest checkout, code limits, refunds and recovery. Confirm consent for historical grant emails before triggering a production backfill.

## Local checks

- Run `node --experimental-strip-types scripts/check-academy.mjs` on Node 22.16. The script asserts all 29 lessons, 11 book titles, original keys, IDs, PDF targets, book-only restrictions, video progress and module boundaries.
- The production build and standalone TypeScript check are separate because the existing Next configuration skips build-time type checking. ESLint was run on changed files.
- Headless Chrome tested 13 pages at widths 375, 768 and 1440 using development preview and fixtures for unavailable integrations. No horizontal overflow or page errors in the final browser run. Each guide selection exercised a chord before and after transposition. Audio output was not independently verified.
- An isolated PostgreSQL-compatible test used a minimal schema plus the existing rewards tables. It exercised the migration twice, replayed completion, refused early graduation, issued one certificate, rejected duplicate approval, reserved 100 of 500 loves and released them. It did not exercise hosted Supabase policies or external services.
- Compared all 54 extracted lesson pages at the same render scale, masking only the changed chapter number on each opening page. Checked a one-page A4 certificate with a long example name.
