"use client";

import { CodeLink } from "@/components/course/CodeLink";
import { LogoHeart } from "@/components/layout/Logo";
import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/validation";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/student");
  const courseId = searchParams.get("course");
  const initialError = searchParams.get("error") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState(initialError);

  const signupHref = `/auth/signup?next=${encodeURIComponent(nextPath)}${courseId ? `&course=${encodeURIComponent(courseId)}` : ""}`;
  const forgotHref = `/auth/forgot-password?next=${encodeURIComponent(nextPath)}`;

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as { error?: string; code?: string; manageUrl?: string };
      if (!response.ok) {
        if (data.code === "DEVICE_LIMIT_REACHED" && data.manageUrl) {
          router.push(`${data.manageUrl}&next=${encodeURIComponent(nextPath)}`);
          return;
        }
        setError(data.error || "Invalid email or password.");
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Could not sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      const response = await fetch("/api/auth/google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next: nextPath }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error || "Unable to start Google sign-in.");
        setGoogleLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Unable to reach Google sign-in.");
      setGoogleLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-ivory px-4 pb-10 pt-24 text-charcoal sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-md border border-charcoal/15 bg-white/70 p-5 shadow-sm sm:p-8">
        <LogoHeart className="mb-4 h-12 text-[#567262]" />
        <p className="text-xs uppercase tracking-[0.22em] text-[#ad684d]">JustPrem Academy</p>
        <h1 className="mt-2 font-serif text-3xl text-charcoal">Student Sign In</h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal/70">
          Sign in to open your lessons or buy the course.
        </p>

        {error && (
          <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={googleLoading || loading}
          onClick={() => void handleGoogleLogin()}
          className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 border border-charcoal/25 bg-white px-4 py-2.5 text-sm font-medium uppercase tracking-widest text-charcoal transition-colors hover:border-charcoal disabled:opacity-60"
        >
          {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
        </button>

        <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-widest text-charcoal/45">
          <span className="h-px flex-1 bg-charcoal/15" />
          <span>or</span>
          <span className="h-px flex-1 bg-charcoal/15" />
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm uppercase tracking-wider text-charcoal/70">
                Password
              </label>
              <Link href={forgotHref} className="text-sm text-[#ad684d] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading || googleLoading}
            className="min-h-11 w-full bg-[#567262] px-5 py-3 text-sm uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
          >
            {loading ? "Signing In…" : "Sign In"}
          </button>
        </form>

        <p className="mt-6 border-t border-charcoal/10 pt-5 text-center text-sm text-charcoal/70">
          New to JustPrem Academy?{" "}
          <Link href={signupHref} className="font-medium text-[#567262] underline underline-offset-4">
            Create Student Account
          </Link>
        </p>
        <CodeLink />
      </div>
    </main>
  );
}

export default function StudentLoginPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ivory pt-32" />}>
      <LoginContent />
    </Suspense>
  );
}

