"use client";

import { ChordKeyboard } from "@/components/student/ChordKeyboard";
import { Level2Invitation, LEVEL_2_PREPARING_TEXT } from "@/components/student/Level2Invitation";
import { LESSON_PDF_LINKS } from "@/lib/student/level1Pdfs";
import { useLevel1Pdfs } from "@/hooks/useLevel1Pdfs";
import { LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BookmarkPlus, Check, ChevronDown, FileText, Keyboard, Loader2, Move, Pause, Play, PlayCircle, RotateCcw, Search, Star } from "lucide-react";
import { KirtanLine, type ChordPositions } from "@/components/student/KirtanLine";
import { StudentShell } from "@/components/student/StudentShell";
import {
  PortalBanner,
  PortalButton,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";
import { useChordPositions } from "@/hooks/useChordPositions";
import { useTanpura } from "@/hooks/useTanpura";
import { CHROMATIC_SCALES } from "@/lib/music/scale-reference";
import type { KirtanLyricLine, KirtanRecord } from "@/lib/student/catalogData";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { displayChord, noteToSemitone, transposeChordSymbol } from "@/lib/student/musicTheory";

type KirtanGuideResponse = {
  mode: "local_preview" | "authenticated";
  profile: { fullName: string; avatarUrl: string | null };
  studentId: string;
  enrolled: boolean;
  hasLevel2: boolean;
  kirtans: KirtanRecord[];
  favorites: Array<{ item_type: string; item_id: string }>;
  chordPositions: Record<string, ChordPositions>;
};

const NO_POSITIONS: ChordPositions = {};
const LINK = "inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--jp-copper-ink)] underline-offset-4 hover:underline";
const PILL = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border px-3 text-sm font-semibold transition-colors";
const PILL_ON = "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]";
const PILL_OFF = "border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]";

const postStudio = (body: Record<string, unknown>) =>
  studentApiFetch("/api/student/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((response) => response.ok, () => false);

function KirtanGuideContent() {
  const router = useRouter();
  const asked = useSearchParams().get("song");
  const [data, setData] = useState<KirtanGuideResponse | null>(null);
  const [error, setError] = useState("");
  const [level, setLevel] = useState<1 | 2>(1);
  const [search, setSearch] = useState("");
  const [kirtanId, setKirtanId] = useState(asked);
  const { all: positions, save: savePositions } = useChordPositions(data?.studentId, data?.chordPositions);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/studio", { signal: controller.signal });
        if (response.status === 401) return router.push("/auth/login?next=/student/kirtan-guide");
        if (!response.ok) throw new Error();
        setData((await response.json()) as KirtanGuideResponse);
      } catch {
        if (!controller.signal.aborted) setError("The Kirtan Guide could not be loaded. Please reload the page.");
      }
    })();
    return () => controller.abort();
  }, [router]);

  const kirtans = data?.kirtans.filter((item) => item.course_id === (level === 1 ? LEVEL_1_ID : LEVEL_2_ID)) ?? [];
  const kirtan = kirtans.find((item) => item.id === kirtanId) ?? kirtans[0];
  // The names from before the book are found too.
  const wanted = search.trim().toLowerCase();
  const found = kirtans.filter((item) => !wanted || `${item.number} ${item.title} ${item.former_title ?? ""}`.toLowerCase().includes(wanted));
  const isFavourite = (id: string) => Boolean(data?.favorites.some((item) => item.item_type === "kirtan" && item.item_id === id));

  const toggleFavourite = async (id: string) => {
    if (!(await postStudio({ action: "toggle_favorite", itemType: "kirtan", itemId: id }))) return;
    setData((now) => now && {
      ...now,
      favorites: now.favorites.some((item) => item.item_type === "kirtan" && item.item_id === id)
        ? now.favorites.filter((item) => !(item.item_type === "kirtan" && item.item_id === id))
        : [...now.favorites, { item_type: "kirtan", item_id: id }],
    });
  };

  return (
    <StudentShell
      studentName={data?.profile.fullName || "Student"}
      avatarUrl={data?.profile.avatarUrl || undefined}
      mode={data?.mode || "authenticated"}
      pageContext="Kirtan Guide"
    >
      <div className="space-y-6">
        <PortalPageHeading title="Kirtan Guide" description="Pick a kirtan, and move it to a key that suits your voice." />

        <div role="group" aria-label="Level" className="flex flex-wrap gap-2">
          {([1, 2] as const).map((item) => (
            <button key={item} type="button" aria-pressed={level === item} onClick={() => setLevel(item)} className={`${PILL} ${level === item ? PILL_ON : PILL_OFF}`}>
              {item === 1 ? "First level" : "Second level"}
            </button>
          ))}
        </div>

        {error ? (
          <PortalBanner tone="danger">{error}</PortalBanner>
        ) : !data ? (
          <PortalLoadingSkeleton rows={4} />
        ) : level === 2 && !data.hasLevel2 ? (
          <Level2Invitation />
        ) : !kirtan ? (
          <PortalBanner>{level === 2 ? LEVEL_2_PREPARING_TEXT : "The kirtans could not be loaded. Please reload the page."}</PortalBanner>
        ) : (
          <div className="grid min-w-0 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-7">
            {/* One field on a phone, a list beside the words on a larger screen. */}
            <label className="relative block lg:hidden">
              <span className="sr-only">Choose a kirtan</span>
              <select
                value={kirtan.id}
                onChange={(event) => setKirtanId(event.target.value)}
                className="min-h-12 w-full appearance-none border border-[var(--jp-border)] bg-[var(--jp-surface)] pl-4 pr-11 text-base"
              >
                {kirtans.map((item) => (
                  <option key={item.id} value={item.id}>{item.number} {item.title}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-4 h-4 w-4 text-[var(--jp-muted)]" />
            </label>

            <PortalSurface as="section" aria-label="Kirtans" className="hidden self-start overflow-hidden lg:block">
              <label className="relative block border-b border-[var(--jp-border)] p-2.5">
                <span className="sr-only">Search the kirtans</span>
                <Search aria-hidden="true" className="pointer-events-none absolute left-5 top-6 h-4 w-4 text-[var(--jp-muted)]" />
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" className="min-h-11 w-full border border-[var(--jp-border)] bg-[var(--jp-surface)] pl-9 pr-3 text-sm" />
              </label>
              {found.length === 0 && <p className="px-4 py-3 text-sm text-[var(--jp-muted)]">No kirtan with that name.</p>}
              {found.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === kirtan.id}
                  onClick={() => setKirtanId(item.id)}
                  className={`flex w-full cursor-pointer items-start gap-3 border-l-[3px] px-4 py-2.5 text-left transition-colors ${
                    item.id === kirtan.id
                      ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]/55"
                      : "border-transparent hover:bg-[var(--jp-surface-soft)]"
                  }`}
                >
                  <span className="jp-notation pt-0.5 text-xs text-[var(--jp-copper-ink)]">{item.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[var(--jp-ink)]">{item.title}</span>
                  </span>
                  {isFavourite(item.id) && <Star aria-label="Favourite" className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-[var(--jp-copper)] text-[var(--jp-copper-ink)]" />}
                </button>
              ))}
            </PortalSurface>

            <div className="min-w-0 space-y-5">
              <KirtanSheet
                key={kirtan.id}
                kirtan={kirtan}
                positions={positions[kirtan.id] ?? NO_POSITIONS}
                onPositions={(next) => savePositions(kirtan.id, next)}
                favourite={isFavourite(kirtan.id)}
                onFavourite={() => void toggleFavourite(kirtan.id)}
              />
              {level === 1 && !data.enrolled && (
                <PortalBanner
                  action={<PortalLinkButton href="/sound-of-devotion/recorded-foundation" size="sm">View the course</PortalLinkButton>}
                >
                  All 11 kirtans open with the course.
                </PortalBanner>
              )}
            </div>
          </div>
        )}
      </div>
    </StudentShell>
  );
}

/** The words of one kirtan. It always opens in its original key. */
function KirtanSheet({
  kirtan,
  positions,
  onPositions,
  favourite,
  onFavourite,
}: {
  kirtan: KirtanRecord;
  positions: ChordPositions;
  onPositions: (positions: ChordPositions) => void;
  favourite: boolean;
  onFavourite: () => void;
}) {
  const minor = kirtan.original_key.endsWith("m");
  const originalRoot = noteToSemitone(kirtan.original_key.replace(/m$/, ""));
  const [root, setRoot] = useState(originalRoot);
  const [chosen, setChosen] = useState(kirtan.original_key);
  const [plays, setPlays] = useState(0);
  const [moving, setMoving] = useState(false);
  const [keyboard, setKeyboard] = useState(true);
  const [practice, setPractice] = useState<"" | "saved" | "failed">("");
  const [librarySave, setLibrarySave] = useState<"" | "saving" | "saved" | "failed">("");
  const { available: pdfs } = useLevel1Pdfs();
  const pdf = LESSON_PDF_LINKS[kirtan.lesson_id]?.find((link) => pdfs.has(link.key));
  const tanpura = useTanpura(root);

  const semitones = (root - originalRoot + 12) % 12;
  const keyName = `${CHROMATIC_SCALES[root]}${minor ? "m" : ""}`;
  const activeChord = transposeChordSymbol(chosen, semitones);

  const sections = useMemo(() => {
    const groups: KirtanLyricLine[][] = [];
    for (const line of kirtan.lyrics) (groups[line.section] ??= []).push(line);
    return groups;
  }, [kirtan]);

  const showChord = (chord: string) => {
    setChosen(transposeChordSymbol(chord, -semitones));
    setKeyboard(true);
    setPlays((count) => count + 1);
  };

  const backToOriginal = () => {
    setRoot(originalRoot);
    setChosen(kirtan.original_key);
    setMoving(false);
    if (Object.keys(positions).length) onPositions({});
  };

  const saveToLibrary = async () => {
    setLibrarySave("saving");
    const response = await studentApiFetch("/api/student/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_arrangement", sourceKirtanId: kirtan.id, title: kirtan.title, semitones, positions }),
    }).catch(() => null);
    setLibrarySave(response?.ok ? "saved" : "failed");
  };

  const logPractice = async () => {
    setPractice("");
    const ok = await postStudio({
      action: "log_practice",
      studioSection: "kirtans",
      itemType: "kirtan",
      itemId: kirtan.id,
      title: kirtan.title,
      musicalKey: keyName,
      durationSeconds: 0,
    });
    setPractice(ok ? "saved" : "failed");
  };

  return (
    <>
      <PortalSurface className="p-4 sm:p-7">
        <div role="group" aria-label="Key" className="grid grid-cols-6 gap-2 xl:grid-cols-12">
          {CHROMATIC_SCALES.map((note, semitone) => (
            <button
              key={note}
              type="button"
              aria-pressed={root === semitone}
              onClick={() => setRoot(semitone)}
              className={`${PILL} !min-w-0 !px-0 ${root === semitone ? PILL_ON : PILL_OFF}`}
            >
              {displayChord(note)}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl leading-tight text-[var(--jp-ink)] sm:text-3xl">{kirtan.title}</h2>
            <p className="mt-1 text-sm text-[var(--jp-muted)]" aria-live="polite">
              Original key: <strong className="jp-notation text-[var(--jp-ink)]">{displayChord(kirtan.original_key)}</strong>
              {semitones !== 0 && (
                <>
                  {" "}· Now in <strong className="jp-notation text-[var(--jp-copper-ink)]">{displayChord(keyName)}</strong>
                </>
              )}
            </p>
          </div>
          <div className="-ml-2 flex shrink-0 items-center gap-1 sm:ml-0">
          <button
            type="button"
            onClick={() => void saveToLibrary()}
            disabled={librarySave === "saving"}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 px-2 text-sm font-semibold text-[var(--jp-copper-ink)] hover:underline"
          >
            {librarySave === "saved" ? <Check aria-hidden="true" className="h-5 w-5" /> : <BookmarkPlus aria-hidden="true" className="h-5 w-5" />}
            <span className="text-left leading-tight">{librarySave === "saved" ? "Saved" : "Save to My Library"}</span>
          </button>
          <button
            type="button"
            onClick={onFavourite}
            aria-pressed={favourite}
            aria-label={favourite ? "Remove from favourites" : "Add to favourites"}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center text-[var(--jp-copper-ink)]"
          >
            <Star aria-hidden="true" className={`h-5 w-5 ${favourite ? "fill-[var(--jp-copper)]" : ""}`} />
          </button>
          </div>
        </div>

        {librarySave === "saved" && <p role="status" className="mt-3 text-sm text-[var(--jp-ink)]">Your key and your chords are kept. <Link href="/student/library" className="font-semibold underline underline-offset-4">Open My Library</Link></p>}
        {librarySave === "failed" && <p role="alert" className="mt-3 text-sm text-[var(--jp-danger-text)]">It could not be saved. Please try again.</p>}

        {kirtan.lesson_id && (
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
            <Link href={`/student/courses/${kirtan.course_id}/lessons/${kirtan.lesson_id}`} className={LINK}>
              <PlayCircle aria-hidden="true" className="h-4 w-4" /> Watch the lesson
            </Link>
            {pdf && (
              <Link href={`/student/resources?pdf=${encodeURIComponent(pdf.key)}`} className={LINK}>
                <FileText aria-hidden="true" className="h-4 w-4" /> Open the PDF
              </Link>
            )}
          </div>
        )}

        {moving && (
          <p role="status" className="mt-4 text-sm text-[var(--jp-ink)]">
            Slide a chord left or right. It stays where you put it.
          </p>
        )}

        <div className="mt-6 space-y-7">
          {sections.map((lines, index) => (
            <section key={index} aria-label={lines[0].stanza_label}>
              <p className="border-b border-[var(--jp-border)] pb-2 text-sm text-[var(--jp-muted)]">
                <span className="font-semibold text-[var(--jp-ink)]">{lines[0].stanza_label}</span>{lines[0].repeat && ` · ${lines[0].repeat}`}
              </p>
              <div className="mt-3 space-y-3">
                {lines.map((line) => (
                  <KirtanLine
                    key={line.line_order}
                    line={line}
                    semitones={semitones}
                    activeChord={activeChord}
                    moving={moving}
                    positions={positions}
                    onChord={showChord}
                    onMove={(key, offset) => onPositions({ ...positions, [key]: offset })}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-2 border-t border-[var(--jp-border)] pt-5 sm:flex sm:flex-wrap">
          <PortalButton variant={tanpura.state === "playing" ? "primary" : "secondary"} aria-pressed={tanpura.state === "playing"} disabled={tanpura.state === "loading"} onClick={() => void tanpura.toggle()}>
            {tanpura.state === "loading" ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : tanpura.state === "playing" ? (
              <Pause aria-hidden="true" className="h-4 w-4" />
            ) : (
              <Play aria-hidden="true" className="h-4 w-4" />
            )}
            Tanpura
          </PortalButton>
          <PortalButton variant={keyboard ? "primary" : "secondary"} aria-pressed={keyboard} onClick={() => setKeyboard((shown) => !shown)}>
            <Keyboard aria-hidden="true" className="h-4 w-4" /> Keyboard
          </PortalButton>
          <PortalButton variant={moving ? "primary" : "secondary"} aria-pressed={moving} onClick={() => setMoving((on) => !on)}>
            <Move aria-hidden="true" className="h-4 w-4" /> Move chords
          </PortalButton>
          <PortalButton variant="secondary" disabled={semitones === 0 && !Object.keys(positions).length} onClick={backToOriginal}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" /> Back to original
          </PortalButton>
        </div>
        {tanpura.state === "failed" && <p role="alert" className="mt-3 text-sm text-[var(--jp-danger-text)]">The tanpura could not start. Please check your connection.</p>}
      </PortalSurface>

      {keyboard && (
        <ChordKeyboard root={root} chord={activeChord} plays={plays} minor={minor} />
      )}

      <PortalSurface className="p-4 sm:p-7">
        {kirtan.glossary.length > 0 && <h3 className="font-serif text-xl text-[var(--jp-ink)]">What am I singing?</h3>}
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {kirtan.glossary.map(([word, meaning]) => (
            <div key={word}>
              <dt className="font-serif text-lg text-[var(--jp-ink)]">{word}</dt>
              <dd className="text-sm leading-relaxed text-[var(--jp-muted)]">{meaning}</dd>
            </div>
          ))}
        </dl>
        {/* These notes name chords in the original key. */}
        {kirtan.description && <p className="mt-5 border-t border-[var(--jp-border)] pt-4 text-sm leading-relaxed text-[var(--jp-ink)]">
          <strong>Listen for it{semitones !== 0 && ` (in ${displayChord(kirtan.original_key)})`}.</strong> {kirtan.description}
        </p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <PortalButton variant="secondary" size="sm" onClick={() => void logPractice()}>Log practice</PortalButton>
          {practice && (
            <span role="status" className="text-sm text-[var(--jp-muted)]">
              {practice === "saved" ? "Added to your practice history." : "Practice could not be saved. Please try again."}
            </span>
          )}
        </div>
      </PortalSurface>
    </>
  );
}

export default function StudentKirtanGuidePage() {
  return (
    <Suspense
      fallback={
        <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] p-6 sm:p-10">
          <div className="mx-auto max-w-6xl">
            <PortalLoadingSkeleton rows={4} />
          </div>
        </div>
      }
    >
      <KirtanGuideContent />
    </Suspense>
  );
}
