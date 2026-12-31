"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Video } from "lucide-react";
import { LessonPayment } from "@/components/student/LessonPayment";
import { PortalBadge, PortalBanner, PortalButton, PortalCard, PortalEmptyState, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading, PortalTabs } from "@/components/student/PortalUI";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { StudentShell } from "@/components/student/StudentShell";
import type { StudentLessons } from "@/lib/academy/liveLessons";
import { formatEUR, LIVE_LESSON } from "@/lib/coursePricing";
import { languageTag } from "@/lib/i18n/languages";
import { studentApiFetch } from "@/lib/student/clientDataCache";

type Data = StudentLessons & { name: string; avatarUrl: string | null; mayAsk: boolean; included: boolean; inIndia: boolean };
type Lesson = Data["lessons"][number];
export type Tab = "book" | "lessons" | "homework" | "messages";
type Send = (body: Record<string, unknown>, done?: string) => Promise<boolean>;

const API = "/api/student/live-lessons";
const rightNow = () => Date.now();
const DAY = 86_400_000;
const FIELD = "mt-2 block w-full rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-3 text-base text-[var(--jp-ink)]";
const PLACES = ["Europe/Berlin", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Kolkata", "Asia/Kathmandu", "Asia/Singapore", "Australia/Sydney"];

/** Dates come in the language of the page: `lang` is a language tag. */
const day = (iso: string, zone: string, lang: string) => new Date(iso).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", timeZone: zone });
const clock = (iso: string, zone: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });
const when = (iso: string, zone: string, lang: string) => `${day(iso, zone, lang)}, ${clock(iso, zone)}`;
const place = (zone: string) => zone.split("/").at(-1)!.replaceAll("_", " ");
const price = (inIndia: boolean) => (inIndia ? `₹${LIVE_LESSON.priceINR.toLocaleString("en-IN")}` : formatEUR(LIVE_LESSON.priceEUR));

/** Lessons with the teacher: choose a time, see what is booked, practise the homework and write to each other. */
export function LiveClasses({ initialTab }: { initialTab: Tab }) {
  const router = useRouter();
  const { language } = useLanguage();
  const lang = language === "en" ? "en-GB" : languageTag(language);
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [zone, setZone] = useState("Europe/Berlin");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [now, setNow] = useState(0);
  const [picked, setTeacher] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await studentApiFetch(API, {}, { force: true });
      if (response.status === 401) return router.push(`/auth/login?next=${encodeURIComponent("/student/live-classes")}`);
      const answer = await response.json();
      if (!response.ok) throw new Error(answer.error);
      setData(answer as Data);
      setNow(rightNow());
    } catch (reason) {
      setError((reason instanceof Error && reason.message) || "Your lessons could not be loaded. Please reload the page.");
    }
  }, [router]);

  useEffect(() => {
    queueMicrotask(() => {
      setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin");
      void load();
    });
    // The teacher may have answered while the page was in the background.
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [load]);

  const send: Send = async (body, done = "") => {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const response = await studentApiFetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const answer = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(answer.error || "This did not work. Please try again.");
        // Someone else may have been faster, so the page shows the times of now.
        if (response.status === 409) void load();
        return false;
      }
      setData(answer as Data);
      setNow(rightNow());
      setNote(done);
      return true;
    } catch {
      setError("There is no connection at the moment. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const go = (next: Tab) => {
    setTab(next);
    setError("");
    setNote("");
    window.history.replaceState(null, "", next === "book" ? "/student/live-classes" : `/student/live-classes?tab=${next}`);
  };

  const lessons = data?.lessons ?? [];
  const next = lessons.filter(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > now).at(-1);
  const waiting = lessons.filter(({ status }) => status === "accepted" || status === "offered").length;
  const todo = lessons.reduce((sum, { homework, homework_done }) => sum + homework.length - homework_done.length, 0);
  // Until the student chooses: the teacher of their newest lesson, or else the first one.
  const open = data?.teachers.filter(({ active }) => active) ?? [];
  const teacher = [picked, lessons[0]?.teacher_id].find((id) => open.some((one) => one.id === id)) ?? open[0]?.id ?? "";
  const props = { lang, teacher, setTeacher, data: data!, zone, busy, send, go, now };

  return (
    <StudentShell studentName={data?.name || "Student"} avatarUrl={data?.avatarUrl} mode="authenticated" pageContext="Lessons with your teacher">
      <div className="space-y-6">
        <PortalPageHeading title="Lessons with your teacher" description={`One to one on Zoom, ${LIVE_LESSON.minutes} minutes.`} />
        {error && <PortalBanner tone="danger">{error}</PortalBanner>}
        {note && <PortalBanner tone="success">{note}</PortalBanner>}
        {!data ? (
          !error && <PortalLoadingSkeleton rows={3} />
        ) : !data.mayAsk && !lessons.length ? (
          <PortalEmptyState icon={<Video className="h-5 w-5" />} title="Lessons come with your course" description="As soon as you have Level 1 or Level 2, you can ask for a private lesson here." action={<PortalLinkButton href="/sound-of-devotion" size="sm">See the courses</PortalLinkButton>} />
        ) : (
          <>
            {next && (
              <PortalCard as="section" aria-label="Your next lesson" className="flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
                <div>
                  <h2 className="font-serif text-2xl text-[var(--jp-ink)]">{when(next.starts_at, zone, lang)}</h2>
                  <p className="mt-1 text-base text-[var(--jp-muted)]">{`Your next lesson · ${place(zone)}`}{!next.zoom_url && <span className="block">The Zoom link comes by email.</span>}</p>
                </div>
                {next.zoom_url && <a href={next.zoom_url} target="_blank" rel="noopener noreferrer" className="jp-button jp-button--primary"><Video className="h-4 w-4" aria-hidden="true" />Join on Zoom</a>}
              </PortalCard>
            )}
            <PortalTabs
              ariaLabel="Lessons with your teacher"
              activeId={tab}
              onChange={go}
              tabs={[
                { id: "book", label: "Book a lesson" },
                { id: "lessons", label: "My lessons", badge: waiting || undefined },
                { id: "homework", label: "Homework", badge: todo || undefined },
                { id: "messages", label: "Messages" },
              ]}
            />
            {tab === "book" && <BookTab {...props} setZone={setZone} />}
            {tab === "lessons" && <LessonsTab {...props} paid={() => { setNote("Thank you. Your lesson is paid."); void load(); }} />}
            {tab === "homework" && <HomeworkTab {...props} />}
            {tab === "messages" && <MessagesTab {...props} />}
          </>
        )}
      </div>
    </StudentShell>
  );
}

/** Shown only when more than one teacher gives lessons. */
function TeacherChoice({ teachers, value, onChange }: { teachers: Data["teachers"]; value: string; onChange: (id: string) => void }) {
  if (teachers.length < 2) return null;
  return (
    <fieldset>
      <legend className="text-base text-[var(--jp-muted)]">Your teacher</legend>
      <div className="mt-2 flex flex-wrap gap-2.5">
        {teachers.map(({ id, name, teaches }) => (
          <label key={id} className={`flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border px-4 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[var(--jp-accent)] ${id === value ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]" : "border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"}`}>
            <input type="radio" name="teacher" value={id} checked={id === value} onChange={() => onChange(id)} className="sr-only" />
            <span className="text-base" data-no-translate>{name}</span>
            {teaches && <span className="text-sm">{teaches}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type TabProps = { lang: string; teacher: string; setTeacher: (id: string) => void; data: Data; zone: string; busy: boolean; send: Send; go: (tab: Tab) => void; now: number };

function BookTab({ lang, teacher, setTeacher, data, zone, setZone, busy, send, go }: TabProps & { setZone: (zone: string) => void }) {
  const [week, setWeek] = useState(0);
  const [picked, setPicked] = useState("");
  const [wish, setWish] = useState("");
  const request = useRef<HTMLDivElement>(null);

  const free = data.free[teacher] ?? [];
  const start = free.length ? Date.parse(free[0]) : 0;
  const weeks = free.length ? Math.floor((Date.parse(free.at(-1)!) - start) / (7 * DAY)) + 1 : 0;
  const shown = Math.min(week, Math.max(0, weeks - 1));
  const days = new Map<string, string[]>();
  for (const iso of free) {
    if (Math.floor((Date.parse(iso) - start) / (7 * DAY)) !== shown) continue;
    days.set(day(iso, zone, lang), [...(days.get(day(iso, zone, lang)) ?? []), iso]);
  }
  // Someone else may have taken the time while the page was open.
  const chosen = free.includes(picked) ? picked : "";
  const cost = data.left > 0 ? `Included for you. You have ${data.left} ${data.left === 1 ? "lesson" : "lessons"} left.` : `${price(data.inIndia)}. You pay only after your teacher says yes.`;

  return (
    <div className="space-y-5">
    <TeacherChoice teachers={data.teachers.filter(({ active }) => active)} value={teacher} onChange={(id) => { setTeacher(id); setWeek(0); setPicked(""); }} />
    <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
      <PortalCard as="section" aria-label="Free times" className="p-5 sm:p-6">
        <label className="flex flex-wrap items-center gap-3 text-base text-[var(--jp-muted)]">
          Times in
          <select value={zone} onChange={(event) => setZone(event.target.value)} className="min-h-11 rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] px-3 text-base text-[var(--jp-ink)]">
            {[...new Set([zone, ...PLACES])].map((id) => <option key={id} value={id}>{place(id)}</option>)}
          </select>
        </label>
        {days.size === 0 ? (
          <p className="mt-5 text-base leading-7 text-[var(--jp-ink)]">There is no free time at the moment. Write to your teacher, and you find a time together.</p>
        ) : (
          <ul className="mt-5 divide-y divide-[var(--jp-border)]">
            {[...days].map(([name, times]) => (
              <li key={name} className="grid gap-3 py-4 sm:grid-cols-[11rem_1fr] sm:items-center">
                <span className="text-base text-[var(--jp-ink)]">{name}</span>
                <span className="flex flex-wrap gap-2">
                  {times.map((iso) => (
                    <button key={iso} type="button" aria-pressed={iso === chosen} aria-label={when(iso, zone, lang)} onClick={() => {
                      setPicked(iso);
                      // On a phone the request is below all the times.
                      requestAnimationFrame(() => request.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
                    }} className={`min-h-11 cursor-pointer rounded-lg border px-4 text-base tabular-nums ${iso === chosen ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]" : "border-[var(--jp-border)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"}`}>
                      {clock(iso, zone)}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {weeks > 1 && (
            <>
              <PortalButton variant="secondary" size="sm" disabled={shown === 0} onClick={() => setWeek(shown - 1)}>Earlier</PortalButton>
              <PortalButton variant="secondary" size="sm" disabled={shown >= weeks - 1} onClick={() => setWeek(shown + 1)}>Later</PortalButton>
            </>
          )}
          <PortalButton variant="quiet" size="sm" onClick={() => go("messages")}>None of these fits? Write to your teacher</PortalButton>
        </div>
      </PortalCard>

      <div ref={request} className="scroll-my-24">
      <PortalCard as="section" aria-label="Your request" className="p-5 sm:p-6">
        {chosen ? (
          <form
            className="space-y-5"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await send({ action: "ask", teacherId: teacher, startsAt: chosen, note: wish, zone })) {
                setPicked("");
                setWish("");
                go("lessons");
              }
            }}
          >
            <h2 className="font-serif text-2xl text-[var(--jp-ink)]">{when(chosen, zone, lang)}</h2>
            <label className="block text-base text-[var(--jp-ink)]">
              What would you like to work on?
              <textarea rows={4} maxLength={1000} value={wish} onChange={(event) => setWish(event.target.value)} placeholder="A kirtan, your voice, a question…" className={FIELD} />
            </label>
            <p className="text-base leading-7 text-[var(--jp-ink)]">{cost}</p>
            <PortalButton type="submit" disabled={busy} className="w-full">{busy ? "One moment…" : "Ask for this time"}</PortalButton>
          </form>
        ) : (
          <>
            <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Choose a time</h2>
            <p className="mt-3 text-base leading-7 text-[var(--jp-ink)]">Your teacher gets your request and answers you by email. The time is held for you until then.</p>
            <p className="mt-3 text-base leading-7 text-[var(--jp-ink)]">{cost}</p>
          </>
        )}
      </PortalCard>
      </div>
    </div>
    </div>
  );
}

const STATE: Record<Lesson["status"], [string, "forest" | "sage" | "copper" | "neutral"]> = {
  asked: ["Waiting for your teacher", "neutral"],
  offered: ["Another time offered", "copper"],
  accepted: ["Your teacher said yes", "copper"],
  booked: ["Booked", "forest"],
  moving: ["Looking for a new time", "copper"],
  declined: ["Not possible", "neutral"],
  cancelled: ["Cancelled", "neutral"],
};

function LessonsTab({ lang, setTeacher, data, zone, busy, send, go, now, paid }: TabProps & { paid: () => void }) {
  const [paying, setPaying] = useState("");
  if (!data.lessons.length) return <PortalEmptyState title="No lessons yet" description="Choose a time and ask for your first lesson." action={<PortalButton size="sm" onClick={() => go("book")}>See the free times</PortalButton>} />;
  return (
    <PortalCard as="section" aria-label="My lessons" className="divide-y divide-[var(--jp-border)] px-5 sm:px-6">
      {data.lessons.map((lesson) => {
        const { id, status } = lesson;
        const past = status === "booked" && Date.parse(lesson.ends_at) < now;
        const hint = status === "accepted" && lesson.pay_until ? <>Your time is held until:{" "}<span data-no-translate>{when(lesson.pay_until, zone, lang)}</span></> : status === "offered" ? "Does this time fit you?" : status === "moving" ? "Your lesson is not lost. Your teacher offers you a new time." : "";
        return (
          <article key={id} className="py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className={`font-serif text-xl text-[var(--jp-ink)] ${["declined", "cancelled", "moving"].includes(status) ? "line-through opacity-70" : ""}`}>{when(lesson.starts_at, zone, lang)}</h3>
              <PortalBadge variant={past ? "neutral" : STATE[status][1]}>{past ? "Done" : STATE[status][0]}</PortalBadge>
            </div>
            {data.teachers.length > 1 && <p className="mt-1 text-base text-[var(--jp-muted)]" data-no-translate>{data.teachers.find((one) => one.id === lesson.teacher_id)?.name}</p>}
            {hint && <p className="mt-2 text-base text-[var(--jp-ink)]">{hint}</p>}
            {lesson.reply && <p className="mt-2 whitespace-pre-line text-base leading-7 text-[var(--jp-muted)]"><span>Your teacher writes:</span> <span data-no-translate>{lesson.reply}</span></p>}
            <div className="mt-3 flex flex-wrap gap-2.5 empty:hidden">
              {status === "accepted" && paying !== id && <PortalButton size="sm" onClick={() => setPaying(id)}>{`Pay ${price(data.inIndia)}`}</PortalButton>}
              {status === "offered" && (
                <>
                  <PortalButton size="sm" disabled={busy} onClick={() => void send({ action: "answer", id, yes: true }, lesson.kind === "included" || lesson.paid ? "Your lesson is booked." : "Good. Now you can pay, and the lesson is booked.")}>Yes, this fits</PortalButton>
                  <PortalButton size="sm" variant="secondary" disabled={busy} onClick={() => void send({ action: "answer", id, yes: false }, "Your teacher knows that this time does not fit.")}>No</PortalButton>
                </>
              )}
              {(status === "asked" || status === "accepted") && <PortalButton size="sm" variant="secondary" disabled={busy} onClick={() => void send({ action: "take_back", id }, "Your request is taken back.")}>Take back</PortalButton>}
              {(status === "moving" || (status === "booked" && !past)) && <PortalButton size="sm" variant="secondary" onClick={() => { setTeacher(lesson.teacher_id); go("messages"); }}>{status === "moving" ? "Write which days fit you" : "Change the time"}</PortalButton>}
              {lesson.homework.length > 0 && <PortalButton size="sm" variant="secondary" onClick={() => go("homework")}>Homework</PortalButton>}
            </div>
            {status === "accepted" && paying === id && <LessonPayment lessonId={id} inIndia={data.inIndia} onPaid={paid} />}
          </article>
        );
      })}
    </PortalCard>
  );
}

function HomeworkTab({ lang, data, zone, busy, send }: TabProps) {
  const given = data.lessons.filter(({ homework }) => homework.length);
  if (!given.length) return <PortalEmptyState title="No homework yet" description="After a lesson, your teacher writes down what to practise. It stays here for you." />;
  return (
    <div className="space-y-5">
      {given.map(({ id, starts_at, homework, homework_done }) => (
        <PortalCard as="section" key={id} className="p-5 sm:p-6">
          <h2 className="font-serif text-2xl text-[var(--jp-ink)]">{day(starts_at, zone, lang)}</h2>
          <ul className="mt-3 divide-y divide-[var(--jp-border)]">
            {homework.map((line, index) => {
              const done = homework_done.includes(index);
              return (
                <li key={index}>
                  <label className="flex min-h-12 cursor-pointer items-start gap-3 py-3 text-base leading-7 text-[var(--jp-ink)]">
                    <input type="checkbox" checked={done} disabled={busy} onChange={() => void send({ action: "homework", id, done: done ? homework_done.filter((one) => one !== index) : [...homework_done, index] })} className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--jp-accent)]" />
                    <span data-no-translate className={done ? "text-[var(--jp-muted)] line-through" : ""}>{line}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-sm text-[var(--jp-muted)]"><span>Practised:</span> {homework_done.length} / {homework.length}</p>
        </PortalCard>
      ))}
    </div>
  );
}

function MessagesTab({ lang, teacher, setTeacher, data, zone, busy, send }: TabProps) {
  const [text, setText] = useState("");
  const messages = data.messages.filter(({ teacher_id }) => teacher_id === teacher);
  return (
    <div className="space-y-5">
    <TeacherChoice teachers={data.teachers.filter(({ active }) => active)} value={teacher} onChange={setTeacher} />
    <PortalCard as="section" aria-label="Messages" className="p-5 sm:p-6">
      {messages.length === 0 && <p className="text-base leading-7 text-[var(--jp-ink)]">Write your first message. Your teacher answers here, and you get an email.</p>}
      <ol className="space-y-3">
        {messages.map((message) => (
          <Bubble key={message.id} mine={!message.from_teacher} time={when(message.created_at, zone, lang)}>{message.body}</Bubble>
        ))}
      </ol>
      <form
        className="mt-6"
        onSubmit={async (event) => {
          event.preventDefault();
          if (text.trim() && (await send({ action: "message", teacherId: teacher, body: text }))) setText("");
        }}
      >
        <label className="block text-base text-[var(--jp-ink)]">
          Your message
          <textarea required rows={3} maxLength={2000} value={text} onChange={(event) => setText(event.target.value)} placeholder="For example: I am free on Tuesday or Friday evening" className={FIELD} />
        </label>
        <PortalButton type="submit" disabled={busy || !text.trim()} className="mt-3">{busy ? "One moment…" : "Send"}</PortalButton>
      </form>
    </PortalCard>
    </div>
  );
}

function Bubble({ mine, time, children }: { mine: boolean; time: string; children: ReactNode }) {
  return (
    <li className={`max-w-[85%] rounded-xl px-4 py-3 text-base leading-7 text-[var(--jp-ink)] ${mine ? "ml-auto bg-[var(--jp-sage)]" : "bg-[var(--jp-surface-soft)]"}`}>
      <p data-no-translate className="whitespace-pre-line break-words">{children}</p>
      <p className="mt-1 text-sm text-[var(--jp-muted)]"><span>{mine ? "You" : "Your teacher"}</span>, {time}</p>
    </li>
  );
}
