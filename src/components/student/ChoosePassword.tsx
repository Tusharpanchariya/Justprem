"use client";

import { Suspense, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { PortalButton } from "@/components/student/PortalUI";
import { FIELD, LABEL } from "@/components/student/PortalDialog";

/** After the one-tap link: a new student can choose a password, or do it later. */
function PasswordLine() {
  const pathname = usePathname();
  const welcome = useSearchParams().get("welcome") === "1";
  const [closed, setClosed] = useState(false);
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  if (!welcome || closed) return null;

  const close = () => {
    setClosed(true);
    window.history.replaceState(null, "", pathname);
  };
  const save = async () => {
    setMessage("");
    try {
      const response = await fetch("/api/auth/set-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) return setMessage(result.error || "Your password could not be saved.");
      setSaved(true);
      window.history.replaceState(null, "", pathname);
    } catch {
      setMessage("There is no connection. Please try again.");
    }
  };

  return (
    <section aria-labelledby="password-title" className="mx-4 mt-4 border-l-[3px] border-[var(--jp-copper)] bg-[var(--jp-surface)] p-4 text-[var(--jp-ink)] sm:mx-6 sm:p-5">
      {saved ? (
        <p role="status" className="text-base">Your password is saved. <button type="button" onClick={close} className="cursor-pointer underline underline-offset-4">Close</button></p>
      ) : (
        <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <h2 id="password-title" className="font-serif text-xl">You are signed in. Choose a password for the next time.</h2>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className={`${LABEL} w-full sm:w-56`}>Password<input required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={FIELD} /></label>
            <label className={`${LABEL} w-full sm:w-56`}>The same again<input required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} className={FIELD} /></label>
            <PortalButton type="submit">Save password</PortalButton>
            <PortalButton type="button" variant="secondary" onClick={close}>Later</PortalButton>
          </div>
          <p className="mt-2 text-sm text-[var(--jp-muted)]">At least 8 characters, with a small letter, a capital letter and a number.</p>
          {message && <p role="alert" className="mt-2 text-sm text-[var(--jp-copper-ink)]">{message}</p>}
        </form>
      )}
    </section>
  );
}

export const ChoosePassword = () => <Suspense><PasswordLine /></Suspense>;
