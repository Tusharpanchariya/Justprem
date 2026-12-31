"use client";

import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { PortalButton, PortalSurface } from "@/components/student/PortalUI";
import { languageTag, OFFERED } from "@/lib/i18n/languages";
import { voiceFor, VOICES_ENABLED } from "@/lib/i18n/voices";
import { studentApiFetch } from "@/lib/student/clientDataCache";

/** Translated already, but not spoken yet. */
const NOT_SPOKEN = OFFERED.filter(({ id }) => id !== "en" && !voiceFor(id));

/** A student asks for the lessons in one more spoken language. Nothing is paid here: the team answers by email. */
export function LanguageRequest() {
  const { language } = useLanguage();
  const [typed, setTyped] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  if (!VOICES_ENABLED) return null;
  const wish = typed ?? NOT_SPOKEN.find(({ id }) => id === language)?.name ?? "";

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setState("sending");
    setError("");
    try {
      const res = await studentApiFetch("/api/student/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: `Request for a new spoken language: ${wish.trim()}` }),
      });
      if (res.ok) return setState("sent");
      setError(((await res.json()) as { error?: string }).error || "Your message was not sent. Please try again.");
    } catch {
      setError("Your message was not sent. Please check your internet and try again.");
    }
    setState("idle");
  };

  return (
    <PortalSurface className="scroll-mt-24 p-6 sm:p-8" id="language">
      <h2 className="font-serif text-2xl text-[var(--jp-ink)]">More spoken languages are coming</h2>
      <p className="mt-2 max-w-2xl text-base leading-relaxed text-[var(--jp-muted)]">
        Would you like to hear the lessons in another language? Tell us which one. A new spoken language has an extra charge. We write to you with the price first, so you pay nothing now.
      </p>
      {state === "sent" ? (
        <p role="status" className="mt-5 text-base text-[var(--jp-ink)]">Thank you. Your request is with our team. We will answer by email.</p>
      ) : (
        <form onSubmit={send} className="mt-5 max-w-xl">
          <div className="flex flex-wrap gap-2" data-no-translate>
            {NOT_SPOKEN.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                lang={languageTag(id)}
                aria-pressed={wish === name}
                onClick={() => setTyped(name)}
                className={`min-h-11 cursor-pointer border px-4 text-base transition-colors ${wish === name ? "border-[var(--jp-accent)] bg-[var(--jp-accent)]/10 text-[var(--jp-ink)]" : "border-[var(--jp-border)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"}`}
              >
                {name}
              </button>
            ))}
          </div>
          <label htmlFor="language-wish" className="mt-4 block text-sm text-[var(--jp-muted)]">
            Your language
          </label>
          <input
            id="language-wish"
            required
            minLength={2}
            maxLength={60}
            autoComplete="off"
            value={wish}
            onChange={(event) => setTyped(event.target.value)}
            className="mt-2 min-h-11 w-full border border-[var(--jp-border)] bg-transparent px-3 text-base text-[var(--jp-ink)]"
          />
          {error && <p role="alert" className="mt-2 text-sm text-[#a3392c]">{error}</p>}
          <PortalButton type="submit" variant="copper" className="mt-4" disabled={state === "sending"}>
            {state === "sending" ? "Sending" : "Send request"}
          </PortalButton>
        </form>
      )}
    </PortalSurface>
  );
}
