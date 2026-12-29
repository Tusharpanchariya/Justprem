"use client";

import Link from "next/link";
import { FormEvent, useState, type ReactNode } from "react";

/** The words of a page that gathers people for the next circle. Without them the page speaks about a course that is not open yet. */
export type CircleWords = { eyebrow: string; title: string; titleEnd: string; paragraphs: string[]; facts?: ReactNode[]; button: string; formTitle: string; thanks: string };
type Props = { courseId: string; courseTitle: string; circle?: CircleWords };

export function CourseInterestRegistration({ courseId, courseTitle, circle }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setError("");
    try {
      const response = await fetch("/api/course-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ courseId, name, email, phone, company }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "We could not save your registration. Please try again.");
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not save your registration. Please try again.");
      setStatus("error");
    }
  }

  const fieldClass = "mt-2 w-full border border-charcoal/20 bg-white/70 px-4 py-3 text-base text-charcoal outline-none transition-colors placeholder:text-charcoal/35 focus:border-[#567262] md:text-sm";

  return <main className="min-h-[75vh] bg-ivory px-6 pb-24 pt-32 text-charcoal selection:bg-[#d9b29c] selection:text-forest">
    <section className="mx-auto grid max-w-6xl gap-12 md:grid-cols-[1fr_.85fr] md:items-center">
      <div className="max-w-2xl">
        <p className="text-[10px] uppercase tracking-[.22em] text-[#ad684d]">{circle?.eyebrow ?? "Just Prem Academy · Registration of Interest"}</p>
        <h1 className="mt-6 font-serif text-[clamp(2.8rem,6vw,5.2rem)] leading-[.9] tracking-[-.04em]">{circle?.title ?? "The Journey"}<br/><em className="text-[#ad684d]">{circle?.titleEnd ?? "Begins Soon!"}</em></h1>
        {circle ? <>
          {circle.paragraphs.map((text, index) => <p key={text} className={`${index ? "mt-4" : "mt-8"} text-base leading-7 text-charcoal/75`}>{text}</p>)}
          {circle.facts && <ul className="mt-8 grid gap-x-8 border-t border-charcoal/15 sm:grid-cols-2">{circle.facts.map((fact, index) => <li key={index} className="border-b border-charcoal/15 py-3 text-base">{fact}</li>)}</ul>}
        </> : <>
        <p className="mt-8 text-base leading-7 text-charcoal/75">We are currently preparing this course to offer you the best possible learning experience. Registrations of interest are now open.</p>
        <p className="mt-4 text-base leading-7 text-charcoal/75">Be the first to know when the course officially launches. Submit your details below, and we will notify you as soon as enrollment becomes available.</p>
        </>}
        <div className="mt-8 border-l-2 border-[#ad684d] pl-5">
          <p className="text-[10px] uppercase tracking-[.2em] text-charcoal/50">Selected course</p>
          <h2 className="mt-2 font-serif text-2xl leading-tight">{courseTitle}</h2>
        </div>
      </div>

      {status === "success" ? <div className="border border-charcoal/15 bg-[#f4efe5] p-7 shadow-[12px_12px_0_#e4ddce] md:p-10" role="status">
        <span className="text-2xl text-[#567262]" aria-hidden="true">✦</span>
        <p className="mt-5 text-[10px] uppercase tracking-[.2em] text-[#ad684d]">Registration received</p>
        <h2 className="mt-3 font-serif text-3xl">{circle ? "Thank you. We have your name." : "Thank You for Registering!"}</h2>
        {circle ? <p className="mt-5 text-base leading-7 text-charcoal/75">{circle.thanks}</p> : <>
        <p className="mt-5 text-sm leading-7 text-charcoal/70">Your interest has been successfully registered.</p>
        <p className="mt-3 text-sm leading-7 text-charcoal/70">We truly appreciate your enthusiasm. Our team is currently working on bringing this course to life. We will notify you via email or phone as soon as the course is officially live and registrations open.</p>
        <p className="mt-3 text-sm leading-7 text-charcoal/70">Stay connected. We look forward to welcoming you!</p>
        </>}
        <Link href="/sound-of-devotion#class-offerings" className="mt-8 inline-flex min-h-12 items-center justify-center bg-[#567262] px-7 text-xs uppercase tracking-[.18em] text-ivory transition-colors hover:bg-forest">Back to Courses</Link>
      </div> : <form onSubmit={submit} className="border border-charcoal/15 bg-[#f4efe5] p-7 shadow-[12px_12px_0_#e4ddce] md:p-10">
        <p className="text-[10px] uppercase tracking-[.2em] text-[#ad684d]">{circle ? "Your place" : "Be the first to hear"}</p>
        <h2 className="mt-3 font-serif text-3xl">{circle?.formTitle ?? "Register your interest"}</h2>
        <div className="mt-7 space-y-5">
          <label aria-hidden="true" className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden">Company<input tabIndex={-1} autoComplete="off" value={company} onChange={(event) => setCompany(event.target.value)}/></label>
          <label className="block text-xs font-medium">Full Name <span aria-hidden="true">*</span><input required autoComplete="name" name="name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} className={fieldClass} placeholder="Your full name"/></label>
          <label className="block text-xs font-medium">Email Address <span aria-hidden="true">*</span><input required type="email" autoComplete="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} className={fieldClass} placeholder="you@example.com"/></label>
          <label className="block text-xs font-medium">Phone Number <span className="font-normal text-charcoal/50">(Optional)</span><input type="tel" autoComplete="tel" name="phone" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={25} className={fieldClass} placeholder="+1 (555) 000-0000"/></label>
        </div>
        {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <button type="submit" disabled={status === "loading"} className="mt-7 min-h-14 w-full bg-[#567262] px-6 text-xs uppercase tracking-[.18em] text-ivory transition-colors hover:bg-forest disabled:cursor-wait disabled:opacity-60">{status === "loading" ? "Saving your registration…" : circle?.button ?? "Notify Me When Live"}</button>
        <p className="mt-4 text-xs leading-5 text-charcoal/55">We’ll use these details only to contact you about this {circle ? "course" : "course launch"}.</p>
      </form>}
    </section>
  </main>;
}
