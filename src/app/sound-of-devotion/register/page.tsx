"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Mail, Sparkles } from "lucide-react";

const COURSE_OPTIONS = [
  {
    id: "recorded-bhakti-foundation",
    label: "108 Harmonium Course · Level 1",
    title: "Just Prem – Sound of Devotion · Level 1 (108 Suro Course)",
    description: "Self-paced foundations of harmonium, chords, sargam, vocal confidence, and kirtan.",
  },
  {
    id: "2-months-bhakti-foundation",
    label: "Path of Bhakti · Level 2",
    title: "Just Prem – Sound of Devotion · Level 2 (€850 Course)",
    description: "Deep dive into Indian classical ragas, all 12 keys, melody creation, and kirtan leadership.",
  },
] as const;

function CourseRegisterContent() {
  const searchParams = useSearchParams();
  const initialCourseParam = searchParams.get("course");

  const [courseId, setCourseId] = useState<string>(
    initialCourseParam === "level-2" || initialCourseParam === "2-months-bhakti-foundation"
      ? "2-months-bhakti-foundation"
      : "recorded-bhakti-foundation",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [experienceNote, setExperienceNote] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [error, setError] = useState("");

  const selectedCourse =
    COURSE_OPTIONS.find((item) => item.id === courseId) || COURSE_OPTIONS[0];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setError("");
    setAlreadyRegistered(false);

    try {
      const response = await fetch("/api/course-interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId,
          name,
          email,
          phone,
          experienceNote,
          sourcePage: "/sound-of-devotion/register",
          company,
        }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        alreadyRegistered?: boolean;
        emailSent?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || "We could not save your registration. Please try again.");
      }

      setAlreadyRegistered(Boolean(result.alreadyRegistered));
      setEmailSent(Boolean(result.emailSent));
      setStatus("success");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not save your registration. Please try again.");
      setStatus("error");
    }
  }

  const fieldClass =
    "mt-2 w-full border border-charcoal/20 bg-white/75 px-4 py-3 text-base text-charcoal outline-none transition-colors placeholder:text-charcoal/35 focus:border-[#567262] md:text-sm";

  return (
    <main className="min-h-[82vh] bg-ivory px-6 pb-24 pt-32 text-charcoal selection:bg-[#d9b29c] selection:text-forest">
      <section className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div className="max-w-2xl pt-2">
          <Link
            href="/sound-of-devotion"
            className="inline-flex items-center text-[11px] uppercase tracking-[0.2em] text-charcoal/60 transition-colors hover:text-[#ad684d]"
          >
            ← Sound of Devotion
          </Link>

          <p className="mt-8 text-[10px] uppercase tracking-[0.22em] text-[#ad684d] md:text-xs">
            JustPrem Academy · Harmonium Course Launch List
          </p>
          <h1 className="mt-5 font-serif text-[clamp(2.6rem,5.5vw,4.8rem)] leading-[0.88] tracking-[-0.04em]">
            Learn harmonium<br />
            <em className="text-[#ad684d]">when we launch.</em>
          </h1>

          <p className="mt-7 max-w-xl text-base leading-relaxed text-charcoal/75">
            Register below to join our official Harmonium Course notification list. As soon as enrollment opens or a new cohort launches, we will send the announcement and direct access link straight to your inbox.
          </p>

          <div className="mt-8 space-y-3 border-l-2 border-[#ad684d] pl-5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-charcoal/55">What you will receive</p>
            <ul className="space-y-2 text-sm text-charcoal/80">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#567262]" />
                First-day launch notification by email
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#567262]" />
                Full module breakdown &amp; downloadable study guides preview
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#567262]" />
                Direct access to the browser Practice Studio while you wait
              </li>
            </ul>
          </div>

          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/sound-of-devotion/recorded-foundation"
              className="inline-flex min-h-11 items-center border border-charcoal/20 px-5 text-xs uppercase tracking-[0.16em] text-charcoal transition-colors hover:border-[#567262] hover:text-[#567262]"
            >
              View Curriculum ↗
            </Link>
            <Link
              href="/practice-studio"
              className="inline-flex min-h-11 items-center border border-charcoal/20 px-5 text-xs uppercase tracking-[0.16em] text-charcoal transition-colors hover:border-[#567262] hover:text-[#567262]"
            >
              Try Practice Studio ↗
            </Link>
          </div>
        </div>

        {status === "success" ? (
          <div className="border border-charcoal/15 bg-[#f4efe5] p-7 shadow-[12px_12px_0_#e4ddce] md:p-10" role="status">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#567262] text-[#efd09a]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="mt-5 text-[10px] uppercase tracking-[0.2em] text-[#ad684d]">
              {alreadyRegistered ? "Already on the list" : "Registration saved"}
            </p>
            <h2 className="mt-3 font-serif text-3xl text-charcoal">
              {alreadyRegistered ? "You are already registered." : "Thank you for joining!"}
            </h2>
            <p className="mt-4 text-sm leading-7 text-charcoal/75">
              {alreadyRegistered
                ? `We already have ${email} saved for ${selectedCourse.label}. You will receive our email notification when enrollment opens.`
                : `Your interest for ${selectedCourse.label} is confirmed.${
                    emailSent
                      ? " We just sent a confirmation email to your inbox."
                      : " We have saved your details and will email you as soon as it goes live."
                  }`}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/sound-of-devotion"
                className="inline-flex min-h-12 items-center justify-center bg-[#567262] px-6 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest"
              >
                Back to Course Section
              </Link>
              <Link
                href="/practice-studio"
                className="inline-flex min-h-12 items-center justify-center border border-charcoal/25 px-6 text-xs uppercase tracking-[0.18em] text-charcoal transition-colors hover:border-charcoal"
              >
                Open Practice Studio
              </Link>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="border border-charcoal/15 bg-[#f4efe5] p-7 shadow-[12px_12px_0_#e4ddce] md:p-10"
          >
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#ad684d]">Be notified first</p>
            <h2 className="mt-3 font-serif text-3xl text-charcoal">Course Launch Registration</h2>

            <div className="mt-6 space-y-5">
              {/* Honeypot anti-bot input */}
              <label aria-hidden="true" className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden">
                Company
                <input tabIndex={-1} autoComplete="off" value={company} onChange={(e) => setCompany(e.target.value)} />
              </label>

              <div>
                <span className="block text-xs font-medium text-charcoal">Select Course *</span>
                <div className="mt-2 grid gap-2.5">
                  {COURSE_OPTIONS.map((option) => {
                    const selected = courseId === option.id;
                    return (
                      <label
                        key={option.id}
                        className={`flex cursor-pointer items-start gap-3 border p-3.5 transition-colors ${
                          selected
                            ? "border-[#567262] bg-white/90"
                            : "border-charcoal/15 bg-white/40 hover:border-charcoal/35"
                        }`}
                      >
                        <input
                          type="radio"
                          name="courseId"
                          value={option.id}
                          checked={selected}
                          onChange={() => setCourseId(option.id)}
                          className="mt-1 accent-[#567262]"
                        />
                        <span>
                          <span className="block font-serif text-base text-charcoal">{option.label}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-charcoal/65">{option.description}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="block text-xs font-medium text-charcoal">
                Full Name <span aria-hidden="true">*</span>
                <input
                  required
                  autoComplete="name"
                  name="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  className={fieldClass}
                  placeholder="Your full name"
                />
              </label>

              <label className="block text-xs font-medium text-charcoal">
                Email Address <span aria-hidden="true">*</span>
                <input
                  required
                  type="email"
                  autoComplete="email"
                  name="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={254}
                  className={fieldClass}
                  placeholder="you@example.com"
                />
              </label>

              <label className="block text-xs font-medium text-charcoal">
                WhatsApp / Phone Number <span className="font-normal text-charcoal/50">(Optional)</span>
                <input
                  type="tel"
                  autoComplete="tel"
                  name="phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={25}
                  className={fieldClass}
                  placeholder="+1 (555) 000-0000"
                />
              </label>

              <label className="block text-xs font-medium text-charcoal">
                Your Harmonium / Singing Background <span className="font-normal text-charcoal/50">(Optional)</span>
                <textarea
                  rows={2}
                  value={experienceNote}
                  onChange={(e) => setExperienceNote(e.target.value)}
                  maxLength={500}
                  className={fieldClass}
                  placeholder="Complete beginner, planning to get a harmonium, or already leading kirtan..."
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={status === "loading"}
              className="mt-7 flex min-h-14 w-full items-center justify-center gap-2.5 bg-[#567262] px-6 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-forest disabled:cursor-wait disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {status === "loading" ? "Saving your registration..." : "Notify Me on Launch"}
            </button>

            <p className="mt-4 text-xs leading-5 text-charcoal/55">
              We send only launch updates and course opening invitations — no spam.
            </p>
          </form>
        )}
      </section>
    </main>
  );
}

export default function CourseRegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-[80vh] bg-ivory px-6 pt-36 text-center text-charcoal">
          <p className="font-serif text-xl">Loading course registration...</p>
        </main>
      }
    >
      <CourseRegisterContent />
    </Suspense>
  );
}
