"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogoHeart } from "@/components/layout/Logo";
import { COURSE_OPEN_TEXT } from "@/lib/academy/courseHome";
import { useCart } from "@/lib/context/CartContext";
import { COURSES } from "@/lib/coursePricing";
import { getCoursePrice } from "@/lib/livePrices";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

const FIELD = "mt-1 w-full border border-charcoal/20 bg-ivory/60 px-3.5 py-2.5 text-base focus:border-[#35492f] focus:outline-none";
const SENT_NOTE = "We have sent you an email. The button in it opens your first lesson.";

function CodeForm() {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();
  const [form, setForm] = useState({ name: "", email: "", code: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState(useSearchParams().get("opened") ? SENT_NOTE : "");
  const change = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/access/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const result = (await response.json()) as { next?: string; note?: string; error?: string; pay?: { courseId: string; code: string } };
      if (!response.ok) setError(result.error || "Please try again in a moment.");
      else if (result.pay) {
        // This code takes off a part of the price.
        const course = COURSES[result.pay.courseId];
        addItem({ id: course.id, name: course.orderName, slug: course.slug, priceEUR: getCoursePrice(course.id).priceEUR, image: getHarmoniumImageUrl("mainpage.JPG") });
        setIsCartOpen(false);
        router.push(`/checkout?code=${encodeURIComponent(result.pay.code)}`);
      } else if (result.next) window.location.assign(result.next);
      else setNote(result.note || SENT_NOTE);
    } catch {
      setError("There is no connection. Please try again.");
    }
    setBusy(false);
  };

  return (
    <main className="min-h-screen bg-ivory px-4 pb-10 pt-24 text-charcoal sm:px-6 sm:pt-28">
      <div className="mx-auto max-w-md border border-charcoal/15 bg-white/70 p-5 shadow-sm sm:p-8">
        <LogoHeart className="mb-4 h-12 text-[#35492f]" />
        {note ? (
          <div role="status">
            <h1 className="font-serif text-3xl leading-tight">{COURSE_OPEN_TEXT}</h1>
            <p className="mt-3 text-base leading-7">{note}</p>
          </div>
        ) : (
          <>
            <h1 className="font-serif text-3xl">I have a code</h1>
            <p className="mt-2 text-base leading-7 text-charcoal/75">Your course opens with this email.</p>
            {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{error}</p>}
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block text-sm text-charcoal/75">Your name<input required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={change("name")} className={FIELD} /></label>
              <label className="block text-sm text-charcoal/75">Email<input required type="email" autoComplete="email" value={form.email} onChange={change("email")} className={FIELD} /></label>
              <label className="block text-sm text-charcoal/75">Code<input required maxLength={100} autoComplete="off" autoCapitalize="characters" value={form.code} onChange={change("code")} className={FIELD} /></label>
              <button type="submit" disabled={busy} className="min-h-12 w-full cursor-pointer bg-[#35492f] px-5 text-base text-ivory transition-colors hover:bg-forest disabled:opacity-60">{busy ? "One moment" : "Open my course"}</button>
            </form>
          </>
        )}
        <p className="mt-6 border-t border-charcoal/10 pt-4 text-center text-sm">
          <Link href="/auth/login" className="inline-flex min-h-11 items-center underline underline-offset-4">Sign in</Link>
        </p>
      </div>
    </main>
  );
}

export default function CodePage() {
  return <Suspense fallback={<main className="min-h-screen bg-ivory" />}><CodeForm /></Suspense>;
}
