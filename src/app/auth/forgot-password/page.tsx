"use client";

import { LogoHeart } from "@/components/layout/Logo";
import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { sanitizeNextPath } from "@/lib/auth/validation";

function ForgotPasswordContent() {
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"), "/sound-of-devotion/recorded-foundation");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error || "Unable to send password reset email.");
        return;
      }
      setMessage(data.message || "If an account exists for that email, a password reset link has been sent.");
    } catch {
      setError("Unable to send reset request right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-ivory px-6 pb-24 pt-32 text-charcoal">
      <div className="mx-auto max-w-md border border-charcoal/15 bg-white/70 p-8 shadow-sm">
        <LogoHeart className="mb-4 h-12 text-[#35492f]" />
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#ad684d]">JustPrem Academy</p>
        <h1 className="mt-2 font-serif text-3xl text-charcoal">Reset Password</h1>
        <p className="mt-2 text-xs leading-relaxed text-charcoal/70">
          Enter your email address and we will send you a secure link to reset your password.
        </p>

        {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">{error}</p>}
        {message && <p role="status" className="mt-4 border border-[#35492f]/30 bg-[#35492f]/10 px-3.5 py-2.5 text-xs text-forest">{message}</p>}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="reset-email" className="mb-1 block text-xs uppercase tracking-wider text-charcoal/70">
              Email Address
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#35492f] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-11 w-full bg-[#35492f] px-5 py-3 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
          >
            {loading ? "Sending Reset Link…" : "Send Password Reset Link"}
          </button>
        </form>

        <p className="mt-6 border-t border-charcoal/10 pt-5 text-center text-xs text-charcoal/70">
          <Link href={`/auth/login?next=${encodeURIComponent(nextPath)}`} className="font-medium text-[#35492f] underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ivory pt-32" />}>
      <ForgotPasswordContent />
    </Suspense>
  );
}

