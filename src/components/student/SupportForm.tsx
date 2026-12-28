"use client";

import { useState, type FormEvent } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { PortalButton } from "@/components/student/PortalUI";

/** A question to the team. The answer comes to the student's email address. */
export function SupportForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = new FormData(event.currentTarget).get("message");
    setState("sending");
    setError("");
    try {
      const res = await studentApiFetch("/api/student/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (res.ok) return setState("sent");
      setError(((await res.json()) as { error?: string }).error || "Your message was not sent. Please try again.");
    } catch {
      setError("Your message was not sent. Please check your internet and try again.");
    }
    setState("idle");
  };

  if (state === "sent") {
    return (
      <div role="status">
        <p className="text-base text-[var(--jp-ink)]">Your message is with our team. We will answer by email.</p>
        <button type="button" onClick={() => setState("idle")} className="mt-3 min-h-11 text-sm font-semibold text-[var(--jp-accent-ink)] underline">
          Write another message
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={send}>
      <label htmlFor="support-message" className="block text-sm text-[var(--jp-muted)]">
        How can we help?
      </label>
      <textarea
        id="support-message"
        name="message"
        required
        minLength={5}
        maxLength={3000}
        rows={4}
        className="mt-2 w-full border border-[var(--jp-border)] bg-transparent p-3 text-base text-[var(--jp-ink)]"
      />
      {error && <p role="alert" className="mt-2 text-sm text-[#a3392c]">{error}</p>}
      <PortalButton type="submit" variant="copper" className="mt-3" disabled={state === "sending"}>
        {state === "sending" ? "Sending" : "Send message"}
      </PortalButton>
    </form>
  );
}
