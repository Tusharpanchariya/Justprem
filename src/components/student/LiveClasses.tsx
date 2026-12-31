"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, FileText, Headphones, Play, Video } from "lucide-react";
import { LessonPayment } from "@/components/student/LessonPayment";
import { PortalBadge, PortalBanner, PortalButton, PortalCard, PortalEmptyState, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading, PortalProgress, PortalTabs } from "@/components/student/PortalUI";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ZoneChoice } from "@/components/student/ZoneChoice";
import { StudentShell } from "@/components/student/StudentShell";
import type { StudentLessons } from "@/lib/academy/liveLessons";
import { CHANGE_HOURS, formatEUR, LESSON_PACKS, LIVE_LESSON } from "@/lib/coursePricing";
import { languageTag } from "@/lib/i18n/languages";
import { usableZone, zonePlace as place } from "@/lib/lessonZones";
import { studentApiFetch } from "@/lib/student/clientDataCache";

type Data = StudentLessons & { name: string; avatarUrl: string | null; mayAsk: boolean; included: boolean; inIndia: boolean };
type Lesson = Data["lessons"][number];
export type Tab = "home" | "book" | "lessons" | "homework" | "messages";
type Send = (body: Record<string, unknown>, done?: string) => Promise<boolean>;

const API = "/api/student/live-lessons";
/** Every click is checked there: only the student of this lesson gets through. */
const opened = (what: "recording" | "calendar" | "file", lesson: string) => `${API}/open?what=${what}&lesson=${lesson}`;
const LINK = "jp-button jp-button--secondary jp-button--sm";
const rightNow = () => Date.now();
const DAY = 86_400_000;
const FIELD = "mt-2 block w-full rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-3 text-base text-[var(--jp-ink)]";

/** Dates come in the language of the page: `lang` is a language tag. */
const day = (iso: string, zone: string, lang: string) => new Date(iso).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", timeZone: zone });
const clock = (iso: string, zone: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone });
const when = (iso: string, zone: string, lang: string) => `${day(iso, zone, lang)}, ${clock(iso, zone)}`;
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
      setZone(usableZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "") || "Europe/Berlin");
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
    window.history.replaceState(null, "", next === "home" ? "/student/live-classes" : `/student/live-classes?tab=${next}`);
  };

  /** Goes to a tab and keeps the message about what was just done. */
  const stay = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", `/student/live-classes?tab=${next}`);
  };

  const lessons = data?.lessons ?? [];
  const next = lessons.filter(({ status, ends_at }) => status === "booked" && Date.parse(ends_at) > now).at(-1);
  const waiting = lessons.filter(({ status }) => status === "accepted" || status === "offered").length;
  const todo = lessons.reduce((sum, { homework, homework_done }) => sum + homework.length - homework_done.length, 0);
  // Until the student chooses: the teacher of their newest lesson, or else the first one.
  const open = data?.teachers.filter(({ active }) => active) ?? [];
  const teacher = [picked, lessons[0]?.teacher_id].find((id) => open.some((one) => one.id === id)) ?? open[0]?.id ?? "";
  const props = { lang, teacher, setTeacher, data: data!, zone, busy, send, go, stay, now };

  return (
    <StudentShell studentName={data?.name || "Student"} avatarUrl={data?.avatarUrl} mode="authenticated" pageContext="My Learning Studio">
      <div className="space-y-6">
        <PortalPageHeading title="My Learning Studio" description={`One to one on Zoom, ${LIVE_LESSON.minutes} minutes.`} />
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
                <div className="flex flex-wrap items-center gap-2.5">
                  {next.zoom_url && <a href={next.zoom_url} target="_blank" rel="noopener noreferrer" className="jp-button jp-button--primary"><Video className="h-4 w-4" aria-hidden="true" /><span>Join on Zoom</span></a>}
                  <a href={opened("calendar", next.id)} className={LINK}><CalendarPlus className="h-4 w-4" aria-hidden="true" /><span>Add to calendar</span></a>
                  {tab !== "lessons" && <PortalButton variant="quiet" size="sm" onClick={() => go("lessons")}>Change the time</PortalButton>}
                </div>
              </PortalCard>
            )}
            <PortalTabs
              ariaLabel="My Learning Studio"
              activeId={tab}
              onChange={go}
              tabs={[
                { id: "home", label: "Overview" },
                { id: "book", label: "Book a lesson" },
                { id: "lessons", label: "My lessons", badge: waiting || undefined },
                { id: "homework", label: "Homework", badge: todo || undefined },
                { id: "messages", label: "Messages" },
              ]}
            />
            {tab === "home" && <HomeTab {...props} />}
            {tab === "book" && <BookTab {...props} setZone={setZone} bought={() => { setNote("Thank you. Your lessons are ready. Choose your first time."); void load(); }} />}
            {tab === "lessons" && <LessonsTab {...props} paid={() => { setNote("Thank you. Your lesson is paid."); void load(); }} />}
            {tab === "homework" && <HomeworkTab {...props} />}
            {tab === "messages" && <MessagesTab {...props} />}
          </>
        )}
      </div>
    </StudentShell>
  );
}

/** Everything at a glance: how many lessons, what was last, and what to practise. */
function HomeTab({ lang, data, zone, go, now }: TabProps) {
  const { completed, reserved, left, total } = data.stats;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const over = data.lessons.filter((lesson) => isOver(lesson, now)).slice(0, 3);
  const work = data.lessons.filter(({ homework, homework_done }) => homework.length > homework_done.length).slice(0, 2);
  const figures: [string, number][] = [["Completed", completed], ["Booked", reserved], ["Still to book", left]];
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <PortalCard as="section" aria-label="Your lessons" className="p-5 sm:p-6 lg:col-span-2">
        <dl className="grid grid-cols-3 divide-x divide-[var(--jp-border)] text-center">
          {figures.map(([label, count]) => (
            <div key={label} className="flex flex-col-reverse justify-end px-2">
              <dt className="text-sm text-[var(--jp-muted)] sm:text-base">{label}</dt>
              <dd className="font-serif text-4xl tabular-nums text-[var(--jp-ink)] sm:text-5xl">{count}</dd>
            </div>
          ))}
        </dl>
        {total > 0 && (
          <div className="mt-6 flex items-center gap-4">
            <div className="flex-1"><PortalProgress value={percent} label="Your progress" /></div>
            <p className="text-sm tabular-nums text-[var(--jp-muted)]" data-no-translate>{percent}%</p>
          </div>
        )}
        <div className="mt-6"><PortalButton onClick={() => go("book")}>{completed + reserved ? "Book my next lesson" : "Book my first lesson"}</PortalButton></div>
      </PortalCard>

      <PortalCard as="section" aria-label="Previous lessons" className="p-5 sm:p-6">
        <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Previous lessons</h2>
        {over.length === 0 && <p className="mt-3 text-base leading-7 text-[var(--jp-muted)]">After your first lesson, you find its recording and your notes here.</p>}
        <ul className="mt-2 divide-y divide-[var(--jp-border)]">
          {over.map((lesson) => (
            <li key={lesson.id} className="py-4">
              <p className="text-base text-[var(--jp-ink)]" data-no-translate>{day(lesson.starts_at, zone, lang)}</p>
              <Recording lesson={lesson} zone={zone} lang={lang} />
            </li>
          ))}
        </ul>
      </PortalCard>

      <PortalCard as="section" aria-label="My homework" className="p-5 sm:p-6">
        <h2 className="font-serif text-2xl text-[var(--jp-ink)]">My homework</h2>
        {work.length === 0 && <p className="mt-3 text-base leading-7 text-[var(--jp-muted)]">Nothing is waiting for you.</p>}
        {work.map((lesson) => (
          <div key={lesson.id} className="mt-3 space-y-3">
            {lesson.goal && <Goal>{lesson.goal}</Goal>}
            <ul className="list-disc space-y-1 pl-5 text-base leading-7 text-[var(--jp-ink)]">
              {lesson.homework.filter((_, index) => !lesson.homework_done.includes(index)).slice(0, 4).map((line, index) => <li key={index} data-no-translate>{line}</li>)}
            </ul>
            <Files lesson={lesson} />
          </div>
        ))}
        {work.length > 0 && <div className="mt-4"><PortalButton size="sm" variant="secondary" onClick={() => go("homework")}>Open my homework</PortalButton></div>}
      </PortalCard>
    </div>
  );
}

const isOver = ({ status, ends_at, completed }: Lesson, now: number) => status === "booked" && (completed || Date.parse(ends_at) < now);

const Goal = ({ children }: { children: string }) => <p className="border-l-[3px] border-[var(--jp-copper)] pl-3 text-base leading-7 text-[var(--jp-ink)]"><span className="text-[var(--jp-muted)]">Your goal:</span>{" "}<span data-no-translate>{children}</span></p>;

function Recording({ lesson: { id, recording, recording_until, recording_pass }, zone, lang }: { lesson: Lesson; zone: string; lang: string }) {
  if (recording === "none") return null;
  if (recording === "processing") return <p className="mt-2 text-base text-[var(--jp-muted)]">The recording is being prepared. You get an email when it is ready.</p>;
  if (recording === "gone") return <p className="mt-2 text-base text-[var(--jp-muted)]">The recording is no longer available.</p>;
  return (
    <div className="mt-2">
      <a href={opened("recording", id)} target="_blank" rel="noopener noreferrer" className={LINK}><Play className="h-4 w-4" aria-hidden="true" /><span>Watch the recording</span></a>
      {recording_until && <p className="mt-2 text-sm text-[var(--jp-muted)]"><span>Available until:</span>{" "}<span data-no-translate>{day(recording_until, zone, lang)}</span></p>}
      {recording_pass && <p className="text-sm text-[var(--jp-muted)]"><span>Passcode, if Zoom asks:</span>{" "}<span data-no-translate className="select-all font-mono">{recording_pass}</span></p>}
    </div>
  );
}

function Files({ lesson }: { lesson: Lesson }) {
  if (!lesson.files.length) return null;
  const link = (file: string) => `${opened("file", lesson.id)}&file=${file}`;
  return (
    <ul className="space-y-2.5">
      {lesson.files.map(({ id, name, audio }) => (
        <li key={id} className="text-base text-[var(--jp-ink)]">
          {audio ? (
            <>
              <p className="flex items-center gap-2"><Headphones className="h-4 w-4 shrink-0" aria-hidden="true" /><span data-no-translate className="break-words">{name}</span></p>
              <audio controls preload="none" src={link(id)} aria-label={name} className="mt-2 w-full max-w-md" />
            </>
          ) : (
            <a href={link(id)} className="inline-flex min-h-11 items-center gap-2 underline underline-offset-4"><FileText className="h-4 w-4 shrink-0" aria-hidden="true" /><span data-no-translate className="break-words">{name}</span></a>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Several lessons at once. They stay with the student until they are booked. */
function Packs({ inIndia, bought }: { inIndia: boolean; bought: () => void }) {
  const [picked, setPicked] = useState("");
  const pack = LESSON_PACKS.find(({ id }) => id === picked);
  return (
    <PortalCard as="section" aria-label="Lesson packages" className="p-5 sm:p-6">
      <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Lesson packages</h2>
      <p className="mt-2 text-base leading-7 text-[var(--jp-muted)]">Pay once, and book each lesson whenever it suits you.</p>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {LESSON_PACKS.map(({ id, lessons, priceEUR, priceINR }) => (
          <button key={id} type="button" aria-pressed={id === picked} onClick={() => setPicked(id === picked ? "" : id)} className={`flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-lg border px-4 text-left text-base text-[var(--jp-ink)] ${id === picked ? "border-[var(--jp-accent)] bg-[var(--jp-surface-soft)]" : "border-[var(--jp-border)] hover:border-[var(--jp-accent)]"}`}>
            <span>{`${lessons} lessons`}</span>
            <strong className="font-medium tabular-nums" data-no-translate>{inIndia ? `₹${priceINR.toLocaleString("en-IN")}` : formatEUR(priceEUR)}</strong>
          </button>
        ))}
      </div>
      {pack && <LessonPayment key={pack.id} pack={pack} inIndia={inIndia} onPaid={() => { setPicked(""); bought(); }} />}
    </PortalCard>
  );
}

/** Another free time of the same teacher for a booked lesson, or no lesson at all. */
function MoveLesson({ lesson, data, zone, lang, busy, send, close }: Pick<TabProps, "data" | "zone" | "lang" | "busy" | "send"> & { lesson: Lesson; close: () => void }) {
  const [time, setTime] = useState("");
  const [sure, setSure] = useState(false);
  const free = data.free[lesson.teacher_id] ?? [];
  const chosen = free.includes(time) ? time : "";
  return (
    <div className="mt-4 max-w-xl space-y-4 rounded-lg bg-[var(--jp-surface-soft)] p-4">
      {free.length > 0 && (
        <label className="block text-base text-[var(--jp-ink)]">
          <span>Choose a new time</span>
          <select value={chosen} onChange={(event) => setTime(event.target.value)} className={FIELD}>
            <option value="">…</option>
            {free.map((iso) => <option key={iso} value={iso} data-no-translate>{when(iso, zone, lang)}</option>)}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-2.5">
        {free.length > 0 && <PortalButton size="sm" disabled={busy || !chosen} onClick={async () => { if (await send({ action: "move", id: lesson.id, startsAt: chosen }, "Your new time is booked.")) close(); }}>Book the new time</PortalButton>}
        {sure
          ? <PortalButton size="sm" variant="danger" disabled={busy} onClick={async () => { if (await send({ action: "call_off", id: lesson.id }, "Your lesson is cancelled. It is not lost.")) close(); }}>Yes, cancel this lesson</PortalButton>
          : <PortalButton size="sm" variant="secondary" onClick={() => setSure(true)}>Cancel the lesson</PortalButton>}
        <PortalButton size="sm" variant="quiet" onClick={close}>Keep it as it is</PortalButton>
      </div>
      <p className="text-sm leading-6 text-[var(--jp-muted)]">A cancelled lesson is not lost. You can use it for another time.</p>
    </div>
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

type TabProps = { lang: string; teacher: string; setTeacher: (id: string) => void; data: Data; zone: string; busy: boolean; send: Send; go: (tab: Tab) => void; stay: (tab: Tab) => void; now: number };

function BookTab({ lang, teacher, setTeacher, data, zone, setZone, busy, send, go, stay, bought }: TabProps & { setZone: (zone: string) => void; bought: () => void }) {
  const [week, setWeek] = useState(0);
  const [picked, setPicked] = useState("");
  const [wish, setWish] = useState("");
  const [record, setRecord] = useState(false);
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
  // A teacher with "auto" agreed to all free times already, so nobody has to wait for an answer.
  const auto = Boolean(data.teachers.find(({ id }) => id === teacher)?.auto);
  const cost = data.left > 0
    ? <><span>Nothing more to pay. Lessons you have left:</span>{" "}<strong className="font-medium" data-no-translate>{data.left}</strong></>
    : auto ? <><strong className="font-medium" data-no-translate>{price(data.inIndia)}</strong>{" · "}<span>You pay in the next step, and then the lesson is booked.</span></>
    : `${price(data.inIndia)}. You pay only after your teacher says yes.`;

  return (
    <div className="space-y-5">
    <TeacherChoice teachers={data.teachers.filter(({ active }) => active)} value={teacher} onChange={(id) => { setTeacher(id); setWeek(0); setPicked(""); }} />
    <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
      <PortalCard as="section" aria-label="Free times" className="p-5 sm:p-6">
        <ZoneChoice zone={zone} lang={lang} onChange={setZone} />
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
              if (await send({ action: "ask", teacherId: teacher, startsAt: chosen, note: wish, zone, record }, !auto ? "" : data.left > 0 ? "Your lesson is booked." : "This time is held for you. Please pay to book it.")) {
                setPicked("");
                setWish("");
                stay("lessons");
              }
            }}
          >
            <h2 className="font-serif text-2xl text-[var(--jp-ink)]">{when(chosen, zone, lang)}</h2>
            <label className="block text-base text-[var(--jp-ink)]">
              What would you like to work on?
              <textarea rows={4} maxLength={1000} value={wish} onChange={(event) => setWish(event.target.value)} placeholder="A kirtan, your voice, a question…" className={FIELD} />
            </label>
            <label className="flex cursor-pointer items-start gap-3 text-base leading-7 text-[var(--jp-ink)]">
              <input type="checkbox" checked={record} onChange={(event) => setRecord(event.target.checked)} className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--jp-accent)]" />
              <span>Yes, record this lesson for me. Only my teacher and I can watch it, for 90 days.</span>
            </label>
            <p className="text-base leading-7 text-[var(--jp-ink)]">{cost}</p>
            <PortalButton type="submit" disabled={busy} className="w-full">{busy ? "One moment…" : auto ? "Book this time" : "Ask for this time"}</PortalButton>
          </form>
        ) : (
          <>
            <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Choose a time</h2>
            <p className="mt-3 text-base leading-7 text-[var(--jp-ink)]">{auto ? "You get an email with the Zoom link and a file for your calendar." : "Your teacher gets your request and answers you by email. The time is held for you until then."}</p>
            <p className="mt-3 text-base leading-7 text-[var(--jp-ink)]">{cost}</p>
          </>
        )}
      </PortalCard>
      </div>
    </div>
    <Packs inIndia={data.inIndia} bought={bought} />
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
  const [moving, setMoving] = useState("");
  if (!data.lessons.length) return <PortalEmptyState title="No lessons yet" description="Choose a time and ask for your first lesson." action={<PortalButton size="sm" onClick={() => go("book")}>See the free times</PortalButton>} />;
  return (
    <PortalCard as="section" aria-label="My lessons" className="divide-y divide-[var(--jp-border)] px-5 sm:px-6">
      {data.lessons.map((lesson) => {
        const { id, status } = lesson;
        const past = isOver(lesson, now);
        const movable = status === "booked" && Date.parse(lesson.starts_at) > now + CHANGE_HOURS * 3_600_000;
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
              {status === "booked" && !past && <a href={opened("calendar", id)} className={LINK}><CalendarPlus className="h-4 w-4" aria-hidden="true" /><span>Add to calendar</span></a>}
              {movable && moving !== id && <PortalButton size="sm" variant="secondary" onClick={() => setMoving(id)}>Change or cancel</PortalButton>}
              {(status === "moving" || (status === "booked" && !past && !movable)) && <PortalButton size="sm" variant="secondary" onClick={() => { setTeacher(lesson.teacher_id); go("messages"); }}>{status === "moving" ? "Write which days fit you" : "Change the time"}</PortalButton>}
              {(lesson.homework.length > 0 || lesson.files.length > 0) && <PortalButton size="sm" variant="secondary" onClick={() => go("homework")}>Homework</PortalButton>}
            </div>
            {past && <Recording lesson={lesson} zone={zone} lang={lang} />}
            {movable && moving === id && <MoveLesson lesson={lesson} data={data} zone={zone} lang={lang} busy={busy} send={send} close={() => setMoving("")} />}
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
      {given.map((lesson) => { const { id, starts_at, homework, homework_done, feedback, goal } = lesson; return (
        <PortalCard as="section" key={id} className="p-5 sm:p-6">
          <h2 className="font-serif text-2xl text-[var(--jp-ink)]">{day(starts_at, zone, lang)}</h2>
          <div className="mt-3 space-y-3 empty:hidden">
            {feedback && <p className="whitespace-pre-line text-base leading-7 text-[var(--jp-ink)]"><span className="text-[var(--jp-muted)]">Your teacher writes:</span>{" "}<span data-no-translate>{feedback}</span></p>}
            {goal && <Goal>{goal}</Goal>}
            <Files lesson={lesson} />
          </div>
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
      ); })}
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
