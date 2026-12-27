"use client";

import { LogoHeart } from "@/components/layout/Logo";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });
      const data = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) {
        setError(data.error || "Unable to update password.");
        return;
      }
      setMessage(data.message || "Password updated. Redirecting to your profile…");
      setTimeout(() => {
        router.push("/student/profile");
        router.refresh();
      }, 900);
    } catch {
      setError("Could not update password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-ivory px-6 pb-24 pt-32 text-charcoal">
      <div className="mx-auto max-w-md border border-charcoal/15 bg-white/70 p-8 shadow-sm">
        <LogoHeart className="mb-4 h-12 text-[#567262]" />
        <p className="text-[10px] uppercase tracking-[0.22em] text-[#ad684d]">JustPrem Academy</p>
        <h1 className="mt-2 font-serif text-3xl text-charcoal">Set New Password</h1>

        {error && <p role="alert" className="mt-4 border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">{error}</p>}
        {message && <p role="status" className="mt-4 border border-[#567262]/30 bg-[#567262]/10 px-3.5 py-2.5 text-xs text-forest">{message}</p>}

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div>
            <label htmlFor="new-password" className="mb-1 block text-xs uppercase tracking-wider text-charcoal/70">
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-sm focus:border-[#567262] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="confirm-new-password" className="mb-1 block text-xs uppercase tracking-wider text-charcoal/70">
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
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
            className="min-h-11 w-full bg-[#567262] px-5 py-3 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:opacity-60"
          >
            {loading ? "Saving Password…" : "Update Password"}
          </button>
        </form>
      </div>
    </main>
  );
}

