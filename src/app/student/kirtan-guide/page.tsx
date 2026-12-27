"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Keyboard, Loader2, Move, Pause, Play, RotateCcw, Star } from "lucide-react";
import { KirtanLine, type ChordPositions } from "@/components/student/KirtanLine";
import { StudentShell } from "@/components/student/StudentShell";
import {
  PortalBanner,
  PortalButton,
  PortalEmptyState,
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
import { displayChord, getChordNotes, noteToSemitone, transposeChordSymbol } from "@/lib/student/musicTheory";

const StudioKeyboardPlayer = dynamic(
  () => import("@/components/student/StudioKeyboardPlayer").then((m) => m.StudioKeyboardPlayer),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-sm text-[var(--jp-muted)]">
        Loading the keyboard
      </div>
    ),
  },
);

type KirtanGuideResponse = {
  mode: "local_preview" | "authenticated";
  profile: { fullName: string; avatarUrl: string | null };
  studentId: string;
  enrolled: boolean;
  kirtans: KirtanRecord[];
  favorites: Array<{ item_type: string; item_id: string }>;
  chordPositions: Record<string, ChordPositions>;
};

const NO_POSITIONS: ChordPositions = {};
const PILL = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border px-3 text-sm font-semibold transition-colors";
const PILL_ON = "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-white";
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

  const kirtan = data?.kirtans.find((item) => item.id === kirtanId) ?? data?.kirtans[0];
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

        {level === 2 ? (
          <PortalEmptyState title="Coming with Level 2" />
        ) : error ? (
          <PortalBanner tone="danger">{error}</PortalBanner>
        ) : !data || !kirtan ? (
          <PortalLoadingSkeleton rows={4} />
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
                {data.kirtans.map((item) => (
                  <option key={item.id} value={item.id}>{item.number} {item.title}</option>
                ))}
              </select>
              <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-4 h-4 w-4 text-[var(--jp-muted)]" />
            </label>

            <PortalSurface as="section" aria-label="Kirtans" className="hidden self-start overflow-hidden lg:block">
              {data.kirtans.map((item) => (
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
                    {item.book_title !== item.title && <span className="block text-xs text-[var(--jp-muted)]">{item.book_title}</span>}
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
              {!data.enrolled && (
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
  const [moving, setMoving] = useState(false);
  const [keyboard, setKeyboard] = useState(true);
  const [practice, setPractice] = useState<"" | "saved" | "failed">("");
  const tanpura = useTanpura(root);

  const semitones = (root - originalRoot + 12) % 12;
  const keyName = `${CHROMATIC_SCALES[root]}${minor ? "m" : ""}`;
  const activeChord = transposeChordSymbol(chosen, semitones);
  const notes = useMemo(() => getChordNotes(activeChord), [activeChord]);
  const highlighted = useMemo(() => new Set(notes.pitchClasses), [notes]);

  const sections = useMemo(() => {
    const groups: KirtanLyricLine[][] = [];
    for (const line of kirtan.lyrics) (groups[line.section] ??= []).push(line);
    return groups;
  }, [kirtan]);

  const showChord = (chord: string) => {
    setChosen(transposeChordSymbol(chord, -semitones));
    setKeyboard(true);
  };

  const backToOriginal = () => {
    setRoot(originalRoot);
    setChosen(kirtan.original_key);
    setMoving(false);
    if (Object.keys(positions).length) onPositions({});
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

        <div className="mt-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-serif text-2xl leading-tight text-[var(--jp-ink)] sm:text-3xl">{kirtan.title}</h2>
            {kirtan.book_title !== kirtan.title && <p className="mt-1 text-sm text-[var(--jp-muted)]">In the book: {kirtan.book_title}</p>}
            <p className="mt-1 text-sm text-[var(--jp-muted)]" aria-live="polite">
              Original key: <strong className="jp-notation text-[var(--jp-ink)]">{displayChord(kirtan.original_key)}</strong>
              {semitones !== 0 && (
                <>
                  {" "}· Now in <strong className="jp-notation text-[var(--jp-copper-ink)]">{displayChord(keyName)}</strong>
                </>
              )}
            </p>
          </div>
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

        {moving && (
          <p role="status" className="mt-4 text-sm text-[var(--jp-ink)]">
            Slide a chord left or right. It stays where you put it.
          </p>
        )}

        <div className="mt-6 space-y-7">
          {sections.map((lines, index) => (
            <section key={index} aria-label={lines[0].stanza_label}>
              <p className="border-b border-[var(--jp-border)] pb-2 text-sm text-[var(--jp-muted)]">
                <span className="font-semibold text-[var(--jp-ink)]">{lines[0].stanza_label}</span> · {lines[0].repeat}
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
        <StudioKeyboardPlayer
          rootSemitone={root}
          highlightedPitches={highlighted}
          chordNotesToPreview={notes.pitchClasses}
          label={`${displayChord(activeChord)} (${notes.noteNames.map(displayChord).join(" – ")})`}
        />
      )}

      <PortalSurface className="p-4 sm:p-7">
        <h3 className="font-serif text-xl text-[var(--jp-ink)]">What am I singing?</h3>
        <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {kirtan.glossary.map(([word, meaning]) => (
            <div key={word}>
              <dt className="font-serif text-lg text-[var(--jp-ink)]">{word}</dt>
              <dd className="text-sm leading-relaxed text-[var(--jp-muted)]">{meaning}</dd>
            </div>
          ))}
        </dl>
        {/* These notes name chords in the original key. */}
        <p className="mt-5 border-t border-[var(--jp-border)] pt-4 text-sm leading-relaxed text-[var(--jp-ink)]">
          <strong>Listen for it{semitones !== 0 && ` (in ${displayChord(kirtan.original_key)})`}.</strong> {kirtan.description}
        </p>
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
