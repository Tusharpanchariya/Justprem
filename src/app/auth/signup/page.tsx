"use client";

import { CodeLink } from "@/components/course/CodeLink";
import { LogoHeart } from "@/components/layout/Logo";
import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/validation";

type RegistrationStep = "details" | "otp" | "password";

function SignupContent() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/student");
  const courseId = searchParams.get("course");

  const [step, setStep] = useState<RegistrationStep>("details");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const loginHref = `/auth/login?next=${encodeURIComponent(nextPath)}${courseId ? `&course=${encodeURIComponent(courseId)}` : ""}`;

  const sendOtp = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email }),
      });
      const data = (await response.json()) as { error?: string; message?: string; retryAfterSeconds?: number; cooldownSeconds?: number };
      if (!response.ok) {
        if (data.retryAfterSeconds) setCooldown(data.retryAfterSeconds);
        setError(data.error || "Unable to send verification code.");
        return;
      }
      setCooldown(data.cooldownSeconds ?? 60);
      setNotice(data.message || "Enter the verification code sent to your email.");
      setStep("otp");
    } catch {
      setError("Network error while sending code.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, otp, fullName }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Verification code is invalid or expired.");
        return;
      }
      setNotice("Email verified. Create a password to finish activating your student account.");
      setStep("password");
    } catch {
      setError("Could not verify code right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword, fullName }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to save password.");
        return;
      }
      // A full page load: the browser still remembers that this page led to the sign-in before.
      window.location.assign(nextPath);
    } catch {
      setError("Unable to complete registration.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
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
        setError(data.error || "Unable to start Google authentication.");
        setGoogleLoading(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Unable to start Google authentication.");
      setGoogleLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-ivory px-4 pb-10 pt-24 text-charcoal sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-md border border-charcoal/15 bg-white/70 p-5 shadow-sm sm:p-8">
        <LogoHeart className="mb-4 h-12 text-[#567262]" />
        <p className="text-xs uppercase tracking-[0.22em] text-[#ad684d]">JustPrem Academy · Step {step === "details" ? "1" : step === "otp" ? "2" : "3"} of 3</p>
        <h1 className="mt-2 font-serif text-3xl text-charcoal">Create Student Account</h1>

        {error && (
          <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-4 border border-[#567262]/30 bg-[#567262]/10 px-3.5 py-2.5 text-sm text-forest">
            {notice}
          </p>
        )}

        {step === "details" && (
          <>
            <button
              type="button"
              disabled={googleLoading || loading}
              onClick={() => void handleGoogleSignup()}
              className="mt-6 flex min-h-11 w-full items-center justify-center gap-2 border border-charcoal/25 bg-white px-4 py-2.5 text-sm font-medium uppercase tracking-widest text-charcoal transition-colors hover:border-charcoal disabled:opacity-60"
            >
              {googleLoading ? "Redirecting to Google…" : "Continue with Google"}
            </button>

            <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-widest text-charcoal/45">
              <span className="h-px flex-1 bg-charcoal/15" />
              <span>or verify email with OTP code</span>
              <span className="h-px flex-1 bg-charcoal/15" />
            </div>

            <form onSubmit={(e) => void sendOtp(e)} className="space-y-4">
              <div>
                <label htmlFor="signup-name" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
                  Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="signup-email" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
                  Email Address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="min-h-11 w-full bg-[#567262] px-5 py-3 text-sm uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
              >
                {loading ? "Sending Verification Code…" : "Send Verification Code"}
              </button>
            </form>
          </>
        )}

        {step === "otp" && (
          <form onSubmit={(e) => void handleVerifyOtp(e)} className="mt-6 space-y-4">
            <p className="text-sm text-charcoal/75">
              Enter the numeric verification code sent to <strong>{email}</strong>.
            </p>
            <div>
              <label htmlFor="signup-otp" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
                Email Verification Code (OTP)
              </label>
              <input
                id="signup-otp"
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="123456"
                className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.35em] focus:border-[#567262] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="min-h-11 w-full bg-[#567262] px-5 py-3 text-sm uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
            >
              {loading ? "Verifying Code…" : "Verify Email Code"}
            </button>

            <div className="flex items-center justify-between pt-2 text-sm">
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={() => void sendOtp()}
                className="text-[#ad684d] hover:underline disabled:text-charcoal/40 disabled:no-underline"
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend verification code"}
              </button>
              <button type="button" onClick={() => setStep("details")} className="text-charcoal/60 hover:underline">
                Change email
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <form onSubmit={(e) => void handleSetPassword(e)} className="mt-6 space-y-4">
            <p className="text-sm text-charcoal/75">
              Your email is verified. Create a password (min 8 chars, uppercase, lowercase, and a number).
            </p>
            <div>
              <label htmlFor="create-password" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
                Create Password
              </label>
              <input
                id="create-password"
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1 block text-sm uppercase tracking-wider text-charcoal/70">
                Confirm Password
              </label>
              <input
                id="confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="min-h-11 w-full bg-[#567262] px-5 py-3 text-sm uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
            >
              {loading ? "Completing Registration…" : "Save Password & Continue"}
            </button>
          </form>
        )}

        <p className="mt-6 border-t border-charcoal/10 pt-5 text-center text-sm text-charcoal/70">
          Already have a student account?{" "}
          <Link href={loginHref} className="font-medium text-[#567262] underline underline-offset-4">
            Sign In
          </Link>
        </p>
        <CodeLink />
      </div>
    </main>
  );
}

export default function StudentSignupPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ivory pt-32" />}>
      <SignupContent />
    </Suspense>
  );
}

