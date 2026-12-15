# JustPrem – Phase 1: Student Authentication, Registration & Profile System

## 1. Architecture Overview

- **Guest Harmonium Shop (Unchanged)**: `/harmoniums`, `/cart`, `/checkout`, and `/api/checkout/*` remain 100% accessible to guests without login or registration.
- **Course Platform Authentication Gate**: Clicking **Enroll Now** on [`/sound-of-devotion/recorded-foundation`](../src/app/sound-of-devotion/recorded-foundation/page.tsx) checks `POST /api/courses/recorded-bhakti-foundation/enroll-intent` server-side:
  - Unauthenticated visitors (`401`) are redirected to `/auth/login?next=/sound-of-devotion/recorded-foundation?enroll=1&course=recorded-bhakti-foundation`.
  - After email OTP signup, password login, or Google OAuth, `/auth/callback` or the auth page returns them to the preserved `next` URL and resumes enrollment automatically.
  - Authenticated students already enrolled (`active` in `course_enrollments`) receive `409 Conflict` (`alreadyEnrolled: true`), preventing duplicate enrollments.
- **Session Management**: Cookie-based SSR via `@supabase/ssr` (`src/lib/supabase/server.ts`) and Next.js 16 `src/proxy.ts`. All protected API routes verify identity server-side via `supabase.auth.getUser()`.

---

## 2. Database Schema & Storage (`supabase_student_auth.sql`)

Run `supabase_student_auth.sql` once in **Supabase Dashboard → SQL Editor**:
- `public.profiles` (`id`, `full_name`, `email`, `avatar_url`, `phone`, `country`, `preferred_language`, `profile_completed`, `created_at`, `updated_at`) with RLS (`auth.uid() = id`) and trigger blocking client edits to `id`, `email`, or `created_at`.
- `public.user_roles` (`id`, `user_id`, `role` in `('admin', 'student')`) with RLS (`SELECT` own rows only; writes restricted strictly to `service_role` / DB triggers).
- `public.course_enrollments` (`id`, `user_id`, `course_id`, `status`, `payment_reference`, `enrolled_at`, unique `(user_id, course_id)`) with RLS (`SELECT` own rows only; writes via `service_role`).
- `auth.users` triggers (`on_auth_user_created`, `on_auth_user_email_updated`) automatically create one profile and default `student` role without duplicates and keep email synced.
- `profile-images` Supabase Storage bucket (2 MB max, `image/jpeg`, `image/png`, `image/webp`) with owner-only folder RLS (`{user_id}/{uuid}.{ext}`).

---

## 3. API Endpoints

### Authentication (`/api/auth/*` & `/auth/callback`)
- `POST /api/auth/signup`: Validates `{ fullName, email }`, enforces 60s resend cooldown + IP rate limit, checks account conflicts via `get_auth_user_status_by_email`, and calls `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true, data: { full_name } } })`.
- `POST /api/auth/verify-otp`: Validates 6-digit numeric OTP and verifies via `supabase.auth.verifyOtp({ email, token, type: 'email' })`, establishing an SSR cookie session.
- `POST /api/auth/set-password`: Requires active verified session (`getUser()`), enforces strong password rules, and sets password via `supabase.auth.updateUser({ password })`.
- `POST /api/auth/login`: Email/password sign-in (`signInWithPassword`), blocks unverified emails, and informs Google-only users cleanly if no password is set yet.
- `POST /api/auth/logout`: Clears session via `signOut()`.
- `POST /api/auth/forgot-password`: Triggers PKCE recovery email pointing to `/auth/callback?next=/auth/reset-password`.
- `POST /api/auth/reset-password`: Requires recovery session (`getUser()`) and updates password via `updateUser()`.
- `POST /api/auth/google`: Starts Google OAuth (`signInWithOAuth`) or authenticated Google identity linking (`linkIdentity` when `{ link: true }`).
- `GET /auth/callback`: Handles OAuth errors/cancellations, exchanges PKCE `code` via `exchangeCodeForSession`, ensures profile + student role, and redirects safely to `next`.

### Student Profile & Course Gate (`/api/student/*` & `/api/courses/*`)
- `GET /api/student/profile`: Returns `profile`, `roles`, linked auth `providers`, `hasEmailPassword`, and `enrollments`.
- `PATCH /api/student/profile`: Updates `full_name`, `phone`, `country`, `preferred_language`, and `profile_completed` for `auth.uid()`.
- `POST /api/student/avatar` & `DELETE /api/student/avatar`: Validates MIME + magic bytes + 2 MB size, uploads to `profile-images/{userId}/{uuid}.{ext}`, deletes old avatar safely.
- `POST /api/student/change-password`: Verifies current password (when present) and sets/updates password.
- `GET /api/courses/[courseId]/enrollment-status` & `POST /api/courses/[courseId]/enroll-intent`: Server-side course authentication & duplicate-enrollment gate.

---

## 4. Supabase Dashboard Configuration Checklist

### A. Required Environment Variables
Set in `.env.local` and production hosting:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`)
- `NEXT_PUBLIC_SITE_URL` (e.g., `https://justprem.shop` in production)

### B. Email OTP & Password Templates (Supabase Dashboard → Authentication → Emails)
1. **Custom SMTP**: Configure Supabase Custom SMTP using your verified sending domain (`orders@justprem.shop` with Resend/SMTP credentials) so auth emails match JustPrem's brand and avoid default rate limits.
2. **Magic Link / Email OTP Template**: Replace `{{ .ConfirmationURL }}` with the numeric token so students receive a **6-digit OTP** instead of a magic link:
   ```html
   <p>Namaste,</p>
   <p>Your JustPrem Academy verification code is:</p>
   <h2 style="letter-spacing: 6px; font-family: monospace;">{{ .Token }}</h2>
   <p>Enter this 6-digit code in the registration form to verify your email and set your password.</p>
   ```
3. **Reset Password Template**: Keep `{{ .ConfirmationURL }}` (PKCE code routes cleanly through `/auth/callback?next=/auth/reset-password`).

### C. Google OAuth & Redirect URLs (Supabase Dashboard → Authentication → Providers & URL Configuration)
1. Enable **Google** provider with Google Cloud OAuth Client ID and Client Secret.
2. Under Google Cloud Console Authorized Redirect URIs, add:
   `https://<YOUR-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback`
3. Under Supabase **Authentication → URL Configuration**:
   - **Site URL**: `https://justprem.shop` (or `http://localhost:3000` for local testing)
   - **Redirect URLs**:
     - `http://localhost:3000/auth/callback`
     - `https://justprem.shop/auth/callback`
4. Enable **Manual Linking** in Supabase Auth settings if supporting explicit post-login Google linking without automatic email merging.

