"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LogoHeart } from "@/components/layout/Logo";

type Answer = { next?: string; ended?: boolean; sent?: boolean; error?: string };

const BUTTON = "mt-7 inline-flex min-h-12 cursor-pointer items-center justify-center bg-[#3f604b] px-8 text-base text-ivory transition-colors hover:bg-forest disabled:opacity-60";

/**
 * Signs in from the button of a welcome email.
 * It runs in the browser, so programs that only read the links of an email never use a device of the student.
 */
export function OpenAccessLink({ token }: { token: string }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [sending, setSending] = useState(false);
  const started = useRef(false);

  const open = useCallback(
    async (again = false) => {
      setSending(true);
      try {
        const response = await fetch("/api/access/open", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, again }) });
        const result = (await response.json()) as Answer;
        // A full page load, so every part of the page knows the new student.
        if (result.next) return window.location.replace(result.next);
        setAnswer(result);
      } catch {
        setAnswer({ error: "There is no connection. Please try again." });
      }
      setSending(false);
    },
    [token],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // Signing in is the outside work of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void open();
  }, [open]);

  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center bg-ivory px-6 pb-16 pt-32 text-center text-charcoal">
      <LogoHeart className="h-14 text-[#3f604b]" />
      {!answer ? (
        <h1 className="mt-6 font-serif text-3xl" role="status">Opening your course</h1>
      ) : answer.sent ? (
        <>
          <h1 className="mt-6 font-serif text-3xl">A new link is on its way</h1>
          <p className="mt-3 max-w-md text-base leading-7">Please look in your email. The button in it opens your course.</p>
        </>
      ) : answer.ended ? (
        <>
          <h1 className="mt-6 font-serif text-3xl">This link has ended</h1>
          <p className="mt-3 max-w-md text-base leading-7">It worked for 7 days. Your course is still yours, and we can send you a new link.</p>
          <button type="button" disabled={sending} onClick={() => void open(true)} className={BUTTON}>Send me a new link</button>
          <Link href="/auth/login" className="mt-3 inline-flex min-h-11 items-center text-base underline underline-offset-4">Sign in with a password</Link>
        </>
      ) : (
        <>
          <h1 className="mt-6 font-serif text-3xl">We could not open your course</h1>
          <p role="alert" className="mt-3 max-w-md text-base leading-7">{answer.error}</p>
          <button type="button" disabled={sending} onClick={() => void open()} className={BUTTON}>Try again</button>
          <Link href="/auth/login" className="mt-3 inline-flex min-h-11 items-center text-base underline underline-offset-4">Sign in</Link>
        </>
      )}
    </div>
  );
}
