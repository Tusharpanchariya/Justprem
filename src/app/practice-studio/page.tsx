"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Square,
} from "lucide-react";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalProgress,
  PortalSectionHeader,
  PortalSurface,
  PortalTabs,
} from "@/components/student/PortalUI";
import {
  FALLBACK_CHORDS,
  FALLBACK_EXERCISES,
  FALLBACK_PROGRESSIONS,
  FALLBACK_RAGAS,
  FALLBACK_SCALES,
} from "@/lib/student/catalogData";
import { CHROMATIC_SCALES } from "@/lib/music/scale-reference";
import {
  extractKeyRootAndQuality,
  getChordFamilyForKey,
  getChordNotes,
  noteToSemitone,
  semitoneToNote,
  transposeChordSymbol,
} from "@/lib/student/musicTheory";

const StudioKeyboardPlayer = dynamic(
  () => import("@/components/student/StudioKeyboardPlayer").then((m) => m.StudioKeyboardPlayer),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-xs text-[var(--jp-muted)]">
        Loading interactive harmonium keyboard...
      </div>
    ),
  },
);

const HarmoniumScalesLibrary = dynamic(
  () => import("@/components/course/HarmoniumScalesLibrary").then((m) => m.HarmoniumScalesLibrary),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-xs text-[var(--jp-muted)]">
        Loading Interactive Harmonium &amp; Tanpura Studio...
      </div>
    ),
  },
);

type StudioTab =
  | "home"
  | "scales"
  | "chords"
  | "family-chords"
  | "progressions"
  | "transpose"
  | "sound-room"
  | "practice";

const STUDIO_TABS: Array<{ id: StudioTab; label: string }> = [
  { id: "home", label: "Home" },
  { id: "scales", label: "Scales & Ragas" },
  { id: "chords", label: "Chords" },
  { id: "family-chords", label: "Family Chords" },
  { id: "progressions", label: "Progressions" },
  { id: "transpose", label: "Transpose" },
  { id: "sound-room", label: "Sound Room" },
  { id: "practice", label: "Practice & Quiz" },
];

const STUDIO_TAB_DETAILS: Record<StudioTab, { title: string; description: string }> = {
  home: {
    title: "Practice Studio",
    description: "Explore devotional music tools, practise scales and chords on the harmonium, and tune your ear at your own pace.",
  },
  scales: {
    title: "Scales & Ragas",
    description: "Choose a Sa, explore scale patterns and raga notes, then hear them on the harmonium keyboard.",
  },
  chords: {
    title: "Chord Library",
    description: "Explore chord qualities and listen to their notes on the interactive keyboard.",
  },
  "family-chords": {
    title: "Family Chords",
    description: "See how chords relate within a key and hear each family member as you explore.",
  },
  progressions: {
    title: "Progressions",
    description: "Study familiar harmonic patterns and loop chord sequences smoothly with audio preview.",
  },
  transpose: {
    title: "Transpose Harmony",
    description: "Shift devotional chord progressions into another vocal key while preserving harmonic relationships.",
  },
  "sound-room": {
    title: "Sound Room",
    description: "Set your Sa and explore the harmonium, tanpura, tempo and metronome tools together.",
  },
  practice: {
    title: "Guided Practice",
    description: "Work through short harmonium and listening exercises and test your ear.",
  },
};

const DAILY_PRACTICE_STEPS: Array<{
  id: string;
  duration: string;
  title: string;
  description: string;
  tab: StudioTab;
}> = [
  { id: "arrive", duration: "2 min", title: "Arrive & listen", description: "Set a comfortable Sa and listen to a steady tanpura drone.", tab: "sound-room" },
  { id: "skill", duration: "3 min", title: "Build a skill", description: "Practise one scale, sargam phrase, or chord shape.", tab: "scales" },
  { id: "harmony", duration: "4 min", title: "Play chord flow", description: "Loop a major or minor progression cleanly with steady bellows.", tab: "progressions" },
  { id: "listen", duration: "3 min", title: "Check understanding", description: "Try a short listening exercise or chord check.", tab: "practice" },
  { id: "reflect", duration: "1 min", title: "Reflect", description: "Notice what felt clear and what you want to revisit tomorrow.", tab: "home" },
];

type PublicStudioApiResponse = {
  authenticated: boolean;
  scales: Array<{ id: string; name: string; scale_type: string; intervals: number[]; swara_pattern: string[]; formula: string; mood: string; description: string }>;
  ragas: Array<{ id: string; name: string; thaat: string; aroha: string; avaroha: string; vadi: string; samvadi: string; time_of_day: string; mood: string; description: string; related_scale_id: string | null }>;
  chords: Array<{ id: string; root_note: string; quality: string; symbol: string; intervals: number[]; fingering: string; mood: string; description: string }>;
  progressions: Array<{ id: string; name: string; scale_quality: "Major" | "Minor"; roman_formula: string; default_key: string; chords: string[]; bpm_suggestion: number; song_examples: string[]; description: string }>;
  exercises: Array<{ id: string; title: string; category: string; difficulty: string; instructions: string; recommended_key: string; recommended_bpm: number; duration_minutes: number }>;
  history: Array<{ id: string; studio_section: string; title: string; musical_key: string | null; duration_seconds: number; score: number | null; practiced_at: string }>;
};

type StudioAudioPreviewRequest = { key: string; pitches: number[]; durationMs?: number };

// Shown at once. The saved history and any newer lists arrive from the API a moment later.
const BUILT_IN_STUDIO: PublicStudioApiResponse = {
  authenticated: false,
  scales: FALLBACK_SCALES,
  ragas: FALLBACK_RAGAS,
  chords: FALLBACK_CHORDS,
  progressions: FALLBACK_PROGRESSIONS as PublicStudioApiResponse["progressions"],
  exercises: FALLBACK_EXERCISES,
  history: [],
};

function PublicPracticeStudioContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab") as StudioTab | null;
  const tab = STUDIO_TABS.some((item) => item.id === requestedTab) ? requestedTab! : "home";

  const setTab = (nextTab: StudioTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", nextTab);
    router.replace(`/practice-studio?${params.toString()}`, { scroll: false });
  };

  const [data, setData] = useState<PublicStudioApiResponse>(BUILT_IN_STUDIO);
  const [error, setError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  // Scales & Family Chords state
  const [selectedScaleId, setSelectedScaleId] = useState("major-bilawal");
  const [scaleRoot, setScaleRoot] = useState<string>("C");
  const [familyRoot, setFamilyRoot] = useState<string>("C");
  const [familyQuality, setFamilyQuality] = useState<"Major" | "Minor">("Major");
  const [chordQualityFilter, setChordQualityFilter] = useState<"all" | "Major" | "Minor">("all");
  const [selectedChordSymbol, setSelectedChordSymbol] = useState("C");

  // Transpose progression state
  const [selectedTransposeProgId, setSelectedTransposeProgId] = useState<string>("");
  const [transposeSemitones, setTransposeSemitones] = useState(0);
  const [transposedChordPreview, setTransposedChordPreview] = useState("C");

  // Progression loop state
  const [playingProgId, setPlayingProgId] = useState<string | null>(null);
  const [progStepIdx, setProgStepIdx] = useState(0);

  // Exercise & routine timers
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [exerciseStartedAt, setExerciseStartedAt] = useState<number | null>(null);
  const [exerciseElapsedSeconds, setExerciseElapsedSeconds] = useState(0);
  const [savedExerciseIds, setSavedExerciseIds] = useState<string[]>([]);

  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<string>("");
  const [routineStartedAt, setRoutineStartedAt] = useState<number | null>(null);
  const [routineElapsedSeconds, setRoutineElapsedSeconds] = useState(0);
  const [routineCompletedSteps, setRoutineCompletedSteps] = useState<string[]>([]);
  const [routineSaved, setRoutineSaved] = useState(false);

  const progressionPreviewHandlerRef = useRef<((request: StudioAudioPreviewRequest) => void) | null>(null);
  const registerProgressionPreviewHandler = useCallback(
    (handler: ((request: StudioAudioPreviewRequest) => void) | null) => {
      progressionPreviewHandlerRef.current = handler;
    },
    [],
  );

  const loadStudio = useCallback(async () => {
    setError("");
    try {
      const res = await fetch("/api/practice-studio", { cache: "no-store" });
      const payload = (await res.json()) as PublicStudioApiResponse & { error?: string };
      if (!res.ok) {
        setError(payload.error || "Unable to open Practice Studio.");
        return;
      }
      setData(payload);
      if (payload.progressions.length > 0) {
        setSelectedTransposeProgId((prev) =>
          payload.progressions.some((p) => p.id === prev) ? prev : payload.progressions[0].id,
        );
      }
    } catch {
      setError("Network error while loading Practice Studio.");
    }
  }, []);

  useEffect(() => {
    // Load studio reference data cleanly on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStudio();
  }, [loadStudio]);

  const logPracticeSession = async (
    studioSection: "scales" | "chords" | "family_chords" | "progressions" | "transpose" | "sound_room" | "practice_quiz",
    itemType: string,
    itemId: string,
    title: string,
    musicalKey?: string,
    score?: number,
    durationSeconds = 0,
  ): Promise<boolean> => {
    setStatusNotice("");
    try {
      const res = await fetch("/api/practice-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_practice",
          studioSection,
          itemType,
          itemId,
          title,
          musicalKey,
          durationSeconds,
          score,
        }),
      });
      if (!res.ok) {
        setStatusNotice("Practice could not be saved. Please try again.");
        return false;
      }
      const payload = (await res.json()) as { persisted?: boolean };
      if (payload.persisted) {
        setStatusNotice(`Saved "${title}" to your Practice History.`);
        void loadStudio();
      } else {
        setStatusNotice(`Completed "${title}" (${Math.max(1, Math.round(durationSeconds / 60))} min session).`);
      }
      return true;
    } catch {
      setStatusNotice("Network issue while finishing practice.");
      return false;
    }
  };

  useEffect(() => {
    if (!playingProgId || !data) return;
    const prog = data.progressions.find((p) => p.id === playingProgId);
    if (!prog) return;
    const msPerBeat = Math.round((60 / Math.max(40, prog.bpm_suggestion)) * 2000);
    const timer = window.setInterval(() => {
      setProgStepIdx((i) => (i + 1) % prog.chords.length);
    }, msPerBeat);
    return () => window.clearInterval(timer);
  }, [playingProgId, data]);

  useEffect(() => {
    if (routineStartedAt === null) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setRoutineElapsedSeconds((elapsed) => elapsed + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [routineStartedAt]);

  useEffect(() => {
    if (exerciseStartedAt === null) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setExerciseElapsedSeconds((elapsed) => elapsed + 1);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [exerciseStartedAt]);

  const activeProgression = data?.progressions.find((item) => item.id === playingProgId) ?? null;
  const activeProgressionChord = activeProgression?.chords.length
    ? activeProgression.chords[progStepIdx % activeProgression.chords.length]
    : null;
  const progressionChordDetail = useMemo(
    () => getChordNotes(activeProgressionChord || selectedChordSymbol),
    [activeProgressionChord, selectedChordSymbol],
  );
  const progressionAudioRequest = useMemo(() => {
    if (!activeProgression || !activeProgressionChord) return null;
    return {
      key: `${activeProgression.id}:${progStepIdx}`,
      pitches: progressionChordDetail.pitchClasses,
      durationMs: Math.round((60 / Math.max(40, activeProgression.bpm_suggestion)) * 2000),
    };
  }, [activeProgression, activeProgressionChord, progStepIdx, progressionChordDetail]);

  const selectedChordDetail = useMemo(() => getChordNotes(selectedChordSymbol), [selectedChordSymbol]);
  const familyChords = useMemo(
    () => getChordFamilyForKey(familyRoot, familyQuality),
    [familyRoot, familyQuality],
  );

  const selectedScale = useMemo(
    () => data?.scales.find((s) => s.id === selectedScaleId) || data?.scales[0] || null,
    [data, selectedScaleId],
  );
  const scaleHighlightedPitches = useMemo(() => {
    if (!selectedScale) return new Set<number>([0, 2, 4, 5, 7, 9, 11]);
    const rootSemi = noteToSemitone(scaleRoot);
    return new Set(selectedScale.intervals.map((step) => (rootSemi + step) % 12));
  }, [selectedScale, scaleRoot]);

  const transposeProg = useMemo(
    () => data?.progressions.find((p) => p.id === selectedTransposeProgId) || data?.progressions[0] || null,
    [data, selectedTransposeProgId],
  );
  const transposeKeyInfo = useMemo(() => {
    if (!transposeProg) return { root: "C", quality: "Major" as const };
    return extractKeyRootAndQuality(transposeProg.default_key);
  }, [transposeProg]);
  const currentTransposedKey = useMemo(() => {
    const newRoot = semitoneToNote(noteToSemitone(transposeKeyInfo.root) + transposeSemitones);
    return `${newRoot} ${transposeKeyInfo.quality}`;
  }, [transposeKeyInfo, transposeSemitones]);
  const transposedProgChords = useMemo(() => {
    if (!transposeProg) return ["C", "F", "G", "C"];
    return transposeProg.chords.map((c) => transposeChordSymbol(c, transposeSemitones));
  }, [transposeProg, transposeSemitones]);
  const displayedTransposedChord = transposedProgChords.includes(transposedChordPreview)
    ? transposedChordPreview
    : transposedProgChords[0] || "C";
  const transposedChordDetail = useMemo(
    () => getChordNotes(displayedTransposedChord),
    [displayedTransposedChord],
  );

  return (
    <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] pt-20 pb-12 sm:pt-28 sm:pb-16">
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 sm:space-y-8 sm:px-6 lg:px-10">
        <div className="space-y-4">
          <PortalPageHeading
            eyebrow="JustPrem · Open Harmonium Studio"
            title={STUDIO_TAB_DETAILS[tab].title}
            description={STUDIO_TAB_DETAILS[tab].description}
            actions={
              <div className="flex flex-wrap items-center gap-2.5">
                <PortalBadge variant={data?.authenticated ? "sage" : "copper"}>
                  {data?.authenticated ? "History Synced" : "Open Practice Studio"}
                </PortalBadge>
                <PortalLinkButton href="/student/kirtan-guide" variant="secondary" size="sm">
                  Course Kirtan Guide
                </PortalLinkButton>
                <PortalLinkButton href="/sound-of-devotion/recorded-foundation" variant="quiet" size="sm">
                  108 Course
                </PortalLinkButton>
              </div>
            }
          />

          <PortalTabs
            ariaLabel="Practice Studio tools"
            activeId={tab}
            onChange={setTab}
            tabs={STUDIO_TABS}
          />
        </div>

        {statusNotice && (
          <PortalBanner tone="success" icon={<CheckCircle2 className="h-4 w-4 text-[var(--jp-accent-ink)]" />}>
            {statusNotice}
          </PortalBanner>
        )}

        {error && <PortalBanner tone="danger">{error}</PortalBanner>}

        {data ? (
          <>
            {/* 1. STUDIO HOME */}
            {tab === "home" && (
              <div className="space-y-10">
                <PortalSurface className="p-6 sm:p-8">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--jp-border)] pb-6">
                    <div className="max-w-2xl">
                      <p className="jp-page-eyebrow">Daily Practice · 13 Minutes</p>
                      <h2 className="mt-1.5 font-serif text-2xl text-[var(--jp-ink)]">
                        Consistent presence without pressure
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--jp-muted)]">
                        Move gently through the five daily steps below — listen to the drone, warm up your fingers, flow through chords, and reflect.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {routineStartedAt !== null && (
                        <span
                          className="jp-notation inline-flex min-h-10 items-center rounded-md border border-[var(--jp-border)] bg-[var(--jp-surface-soft)] px-3.5 text-xs font-semibold text-[var(--jp-ink)]"
                          role="status"
                          aria-live="off"
                        >
                          {Math.floor(routineElapsedSeconds / 60).toString().padStart(2, "0")}:
                          {(routineElapsedSeconds % 60).toString().padStart(2, "0")}
                        </span>
                      )}
                      {routineStartedAt === null && !routineSaved && (
                        <PortalButton
                          variant="primary"
                          onClick={() => {
                            setRoutineCompletedSteps([]);
                            setRoutineElapsedSeconds(0);
                            setRoutineSaved(false);
                            setRoutineStartedAt(Date.now());
                          }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Start Daily Practice
                        </PortalButton>
                      )}
                      {routineStartedAt !== null && routineCompletedSteps.length === DAILY_PRACTICE_STEPS.length && (
                        <PortalButton
                          variant="primary"
                          onClick={() => {
                            const seconds = Math.max(1, routineElapsedSeconds);
                            void logPracticeSession(
                              "practice_quiz",
                              "daily_routine",
                              "daily-guided-practice",
                              "Guided daily practice",
                              scaleRoot,
                              undefined,
                              seconds,
                            ).then((saved) => {
                              if (saved) {
                                setRoutineElapsedSeconds(seconds);
                                setRoutineStartedAt(null);
                                setRoutineSaved(true);
                              }
                            });
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Finish Session
                        </PortalButton>
                      )}
                      {routineSaved && <PortalBadge variant="sage">Session Complete</PortalBadge>}
                    </div>
                  </div>

                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between text-xs text-[var(--jp-muted)]">
                      <span>
                        {routineCompletedSteps.length} of {DAILY_PRACTICE_STEPS.length} daily steps complete
                      </span>
                      <span className="jp-notation font-semibold text-[var(--jp-accent-ink)]">
                        {Math.round((routineCompletedSteps.length / DAILY_PRACTICE_STEPS.length) * 100)}%
                      </span>
                    </div>
                    <PortalProgress
                      value={(routineCompletedSteps.length / DAILY_PRACTICE_STEPS.length) * 100}
                      label="Daily practice steps completion"
                    />
                  </div>

                  <ol className="mt-6 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                    {DAILY_PRACTICE_STEPS.map((step, idx) => {
                      const isComplete = routineCompletedSteps.includes(step.id);
                      return (
                        <li
                          key={step.id}
                          className={`flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center ${
                            isComplete ? "opacity-80" : ""
                          }`}
                        >
                          <div className="flex min-w-0 items-start gap-4">
                            <span className="jp-notation mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--jp-surface-soft)] text-xs font-semibold text-[var(--jp-ink)]">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--jp-ink)]">{step.title}</span>
                                <span className="jp-notation text-xs text-[var(--jp-copper-ink)]">{step.duration}</span>
                              </div>
                              <p className="mt-0.5 text-sm text-[var(--jp-muted)]">{step.description}</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:pl-0">
                            <PortalButton
                              variant="quiet"
                              size="sm"
                              onClick={() => setTab(step.tab)}
                            >
                              {step.tab === "home"
                                ? "Overview"
                                : `Open ${STUDIO_TABS.find((item) => item.id === step.tab)?.label}`}
                            </PortalButton>
                            <PortalButton
                              variant={isComplete ? "secondary" : "copper"}
                              size="sm"
                              disabled={routineStartedAt === null || routineSaved}
                              aria-pressed={isComplete}
                              onClick={() =>
                                setRoutineCompletedSteps((prev) =>
                                  isComplete ? prev.filter((id) => id !== step.id) : [...prev, step.id],
                                )
                              }
                            >
                              {isComplete ? "Completed" : "Mark Done"}
                            </PortalButton>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </PortalSurface>

                <div className="grid gap-8 lg:grid-cols-2">
                  <section className="space-y-4">
                    <PortalSectionHeader
                      eyebrow="Interactive Instruments"
                      title="Sound Room & Harmonium"
                      description="Play live recorded harmonium notes alongside a tunable tanpura drone and metronome."
                      actions={
                        <PortalButton variant="primary" size="sm" onClick={() => setTab("sound-room")}>
                          <Music className="h-3.5 w-3.5" />
                          Open Sound Room
                        </PortalButton>
                      }
                    />

                    <PortalSurface className="divide-y divide-[var(--jp-border)]">
                      {[
                        { label: "Scales & Devotional Ragas", sub: "12 movable Sa keys with swara patterns", target: "scales" as StudioTab },
                        { label: "Major & Minor Chord Library", sub: "Keyboard diagrams, fingerings & audio", target: "chords" as StudioTab },
                        { label: "Harmony Family Matrix", sub: "See how I, IV, V & vi relate inside any key", target: "family-chords" as StudioTab },
                        { label: "Progression Transposer", sub: "Shift progressions smoothly to fit your voice", target: "transpose" as StudioTab },
                      ].map((tool) => (
                        <button
                          key={tool.target}
                          type="button"
                          onClick={() => setTab(tool.target)}
                          className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--jp-surface-soft)]/60"
                        >
                          <div>
                            <p className="font-medium text-[var(--jp-ink)]">{tool.label}</p>
                            <p className="text-xs text-[var(--jp-muted)]">{tool.sub}</p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[var(--jp-accent-ink)]">Open</span>
                        </button>
                      ))}
                    </PortalSurface>
                  </section>

                  <section className="space-y-4">
                    <PortalSectionHeader
                      eyebrow="Skill Building"
                      title="Guided exercises"
                      actions={
                        <PortalButton variant="secondary" size="sm" onClick={() => setTab("practice")}>
                          All Exercises
                        </PortalButton>
                      }
                    />

                    <PortalSurface className="divide-y divide-[var(--jp-border)]">
                      {data.exercises.slice(0, 4).map((ex) => (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => setTab("practice")}
                          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[var(--jp-surface-soft)]/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--jp-ink)]">{ex.title}</p>
                            <p className="jp-notation mt-0.5 text-xs text-[var(--jp-muted)]">
                              Key {ex.recommended_key} · {ex.recommended_bpm} BPM · {ex.duration_minutes} min
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-semibold text-[var(--jp-accent-ink)]">Open</span>
                        </button>
                      ))}
                    </PortalSurface>
                  </section>
                </div>
              </div>
            )}

            {/* 2. SCALES & RAGAS */}
            {tab === "scales" && (
              <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-2">
                  <PortalSurface className="p-4 sm:p-6">
                    <p className="jp-page-eyebrow">1. Select Your Sa &amp; Scale</p>
                    <div className="mt-4 grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:flex md:flex-wrap">
                      {CHROMATIC_SCALES.map((note) => (
                        <button
                          key={note}
                          type="button"
                          onClick={() => setScaleRoot(note)}
                          aria-pressed={scaleRoot === note}
                          className={`jp-notation min-h-10 rounded-md px-2.5 text-xs font-semibold transition sm:px-3 ${
                            scaleRoot === note
                              ? "bg-[var(--jp-copper)] text-white"
                              : "border border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                          }`}
                        >
                          {note}
                        </button>
                      ))}
                    </div>

                    <div className="mt-5 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                      {data.scales.map((sc) => {
                        const active = selectedScale?.id === sc.id;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setSelectedScaleId(sc.id)}
                            aria-pressed={active}
                            className={`w-full px-3 py-3.5 text-left transition-colors ${
                              active
                                ? "bg-[var(--jp-sage)]/55"
                                : "hover:bg-[var(--jp-surface-soft)]/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <strong className="text-[var(--jp-ink)]">{sc.name}</strong>
                              <span className="jp-notation text-xs text-[var(--jp-copper-ink)]">{sc.formula}</span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">{sc.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </PortalSurface>

                  <PortalSurface className="p-6">
                    <p className="jp-page-eyebrow">2. Devotional Ragas Reference</p>
                    <div className="mt-4 divide-y divide-[var(--jp-border)]">
                      {data.ragas.map((r) => (
                        <div key={r.id} className="py-4 first:pt-0 last:pb-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-serif text-xl text-[var(--jp-ink)]">{r.name}</h3>
                            <PortalBadge variant="sage">Thaat: {r.thaat}</PortalBadge>
                          </div>
                          <p className="jp-notation mt-2 text-xs text-[var(--jp-muted)]">
                            <strong>Aroha:</strong> {r.aroha} &nbsp;·&nbsp; <strong>Avaroha:</strong> {r.avaroha}
                          </p>
                          <p className="mt-1 text-xs text-[var(--jp-muted)]">
                            Vadi: <span className="jp-notation">{r.vadi}</span> · Samvadi:{" "}
                            <span className="jp-notation">{r.samvadi}</span> · {r.time_of_day}
                          </p>
                          <p className="mt-2 text-sm leading-relaxed text-[var(--jp-ink)]">{r.description}</p>
                        </div>
                      ))}
                    </div>
                  </PortalSurface>
                </div>

                {selectedScale && (
                  <StudioKeyboardPlayer
                    rootSemitone={noteToSemitone(scaleRoot)}
                    highlightedPitches={scaleHighlightedPitches}
                    chordNotesToPreview={selectedScale.intervals.map((i) => (noteToSemitone(scaleRoot) + i) % 12)}
                    label={`${scaleRoot} · ${selectedScale.name} (${selectedScale.swara_pattern.join(" – ")})`}
                  />
                )}
              </div>
            )}

            {/* 3. CHORDS */}
            {tab === "chords" && (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2">
                  {(["all", "Major", "Minor"] as const).map((f) => (
                    <PortalButton
                      key={f}
                      variant={chordQualityFilter === f ? "primary" : "secondary"}
                      size="sm"
                      aria-pressed={chordQualityFilter === f}
                      onClick={() => setChordQualityFilter(f)}
                    >
                      {f === "all" ? "All Chords" : `${f} Chords`}
                    </PortalButton>
                  ))}
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  {data.chords
                    .filter((c) => chordQualityFilter === "all" || c.quality === chordQualityFilter)
                    .map((chord) => {
                      const active = selectedChordSymbol === chord.symbol;
                      return (
                        <button
                          key={chord.id}
                          type="button"
                          onClick={() => setSelectedChordSymbol(chord.symbol)}
                          aria-pressed={active}
                          className={`rounded-xl border p-4 text-left transition ${
                            active
                              ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]/55 shadow-xs"
                              : "border-[var(--jp-border)] bg-[var(--jp-surface)] hover:border-[var(--jp-accent)]/50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-serif text-2xl text-[var(--jp-ink)]">{chord.symbol}</span>
                            <PortalBadge variant={active ? "forest" : "neutral"}>{chord.quality}</PortalBadge>
                          </div>
                          <p className="jp-notation mt-2 text-xs font-semibold text-[var(--jp-ink)]">
                            {getChordNotes(chord.symbol).noteNames.join(" · ")}
                          </p>
                          <p className="jp-notation mt-1 text-xs text-[var(--jp-accent-ink)]">{chord.fingering}</p>
                          <p className="mt-1.5 text-xs text-[var(--jp-muted)]">
                            Intervals {chord.intervals.join("–")} · {chord.mood}
                          </p>
                          <p className="mt-2 text-xs leading-relaxed text-[var(--jp-muted)]">{chord.description}</p>
                        </button>
                      );
                    })}
                </div>

                <StudioKeyboardPlayer
                  rootSemitone={noteToSemitone(selectedChordDetail.root)}
                  highlightedPitches={new Set(selectedChordDetail.pitchClasses)}
                  chordNotesToPreview={selectedChordDetail.pitchClasses}
                  label={`Chord Diagram: ${selectedChordSymbol} (${selectedChordDetail.noteNames.join(" – ")})`}
                />
              </div>
            )}

            {/* 4. FAMILY CHORDS */}
            {tab === "family-chords" && (
              <div className="space-y-6">
                <PortalSurface className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--jp-border)] p-6">
                    <div>
                      <p className="jp-page-eyebrow">Harmony Matrix</p>
                      <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">
                        {familyRoot} {familyQuality} Chord Family
                      </h2>
                    </div>

                    <div className="flex gap-2">
                      {(["Major", "Minor"] as const).map((q) => (
                        <PortalButton
                          key={q}
                          variant={familyQuality === q ? "primary" : "secondary"}
                          size="sm"
                          aria-pressed={familyQuality === q}
                          onClick={() => setFamilyQuality(q)}
                        >
                          {q}
                        </PortalButton>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 border-b border-[var(--jp-border)] bg-[var(--jp-surface-soft)]/50 px-4 py-4 sm:grid-cols-6 sm:px-6 md:flex md:flex-wrap">
                    {CHROMATIC_SCALES.map((note) => (
                      <button
                        key={note}
                        type="button"
                        onClick={() => setFamilyRoot(note)}
                        aria-pressed={familyRoot === note}
                        className={`jp-notation min-h-10 rounded-md px-2.5 text-xs font-semibold transition sm:px-3 ${
                          familyRoot === note
                            ? "bg-[var(--jp-copper)] text-white"
                            : "border border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                        }`}
                      >
                        {note}
                      </button>
                    ))}
                  </div>

                  <div className="grid divide-y divide-[var(--jp-border)] sm:grid-cols-2 lg:grid-cols-4 sm:divide-x">
                    {familyChords.map((fc) => {
                      const active = selectedChordSymbol === fc.symbol;
                      return (
                        <button
                          key={fc.roman}
                          type="button"
                          onClick={() => setSelectedChordSymbol(fc.symbol)}
                          aria-pressed={active}
                          className={`p-5 text-left transition-colors ${
                            active
                              ? "bg-[var(--jp-sage)]/55"
                              : "hover:bg-[var(--jp-surface-soft)]/45"
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="jp-notation font-semibold text-[var(--jp-copper-ink)]">{fc.roman}</span>
                            <span className="text-[var(--jp-muted)]">{fc.role}</span>
                          </div>
                          <p className="mt-1.5 font-serif text-2xl text-[var(--jp-ink)]">{fc.symbol}</p>
                          <p className="jp-notation mt-1 text-xs text-[var(--jp-muted)]">{fc.noteNames.join(" – ")}</p>
                        </button>
                      );
                    })}
                  </div>
                </PortalSurface>

                <StudioKeyboardPlayer
                  rootSemitone={noteToSemitone(familyRoot)}
                  highlightedPitches={new Set(selectedChordDetail.pitchClasses)}
                  chordNotesToPreview={selectedChordDetail.pitchClasses}
                  label={`Selected Family Chord: ${selectedChordSymbol} (${selectedChordDetail.noteNames.join(" – ")})`}
                />
              </div>
            )}

            {/* 5. PROGRESSIONS */}
            {tab === "progressions" && (
              <div className="space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  {data.progressions.map((prog) => {
                    const isPlaying = playingProgId === prog.id;
                    const activeStepChord = isPlaying ? prog.chords[progStepIdx % prog.chords.length] : null;
                    return (
                      <PortalSurface key={prog.id} className="flex flex-col justify-between p-6">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="jp-notation text-xs font-semibold uppercase tracking-[0.14em] text-[var(--jp-copper-ink)]">
                                {prog.scale_quality} · {prog.bpm_suggestion} BPM
                              </p>
                              <h2 className="mt-1 font-serif text-xl text-[var(--jp-ink)]">{prog.name}</h2>
                            </div>
                            <PortalButton
                              variant={isPlaying ? "copper" : "primary"}
                              size="sm"
                              onClick={() => {
                                if (isPlaying) {
                                  setPlayingProgId(null);
                                  return;
                                }
                                setProgStepIdx(0);
                                const firstChord = prog.chords[0];
                                if (firstChord) {
                                  progressionPreviewHandlerRef.current?.({
                                    key: `${prog.id}:0`,
                                    pitches: getChordNotes(firstChord).pitchClasses,
                                    durationMs: Math.round((60 / Math.max(40, prog.bpm_suggestion)) * 2000),
                                  });
                                }
                                setPlayingProgId(prog.id);
                              }}
                            >
                              {isPlaying ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                              {isPlaying ? "Stop" : "Play Loop"}
                            </PortalButton>
                          </div>

                          <p className="mt-2.5 text-sm leading-relaxed text-[var(--jp-muted)]">{prog.description}</p>

                          <div className="mt-4 flex flex-wrap gap-2">
                            {prog.chords.map((ch, idx) => (
                              <button
                                key={`${prog.id}-${idx}`}
                                type="button"
                                onClick={() => setSelectedChordSymbol(ch)}
                                aria-pressed={activeStepChord === ch && progStepIdx === idx}
                                className={`jp-notation rounded-md px-3.5 py-2 text-xs font-semibold transition ${
                                  activeStepChord === ch && progStepIdx === idx
                                    ? "bg-[var(--jp-copper)] text-white"
                                    : "border border-[var(--jp-border)] bg-[var(--jp-surface-soft)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                                }`}
                              >
                                {ch}
                              </button>
                            ))}
                          </div>
                        </div>

                        <p className="mt-4 border-t border-[var(--jp-border)] pt-3 text-xs text-[var(--jp-muted)]">
                          Formula: <span className="jp-notation">{prog.roman_formula}</span>
                        </p>
                      </PortalSurface>
                    );
                  })}
                </div>

                <StudioKeyboardPlayer
                  rootSemitone={noteToSemitone(progressionChordDetail.root)}
                  highlightedPitches={new Set(progressionChordDetail.pitchClasses)}
                  chordNotesToPreview={progressionChordDetail.pitchClasses}
                  autoPreviewRequest={progressionAudioRequest}
                  onPreviewHandlerReady={registerProgressionPreviewHandler}
                  label={`${activeProgressionChord ? "Playing progression chord" : "Progression chord shape"}: ${activeProgressionChord || selectedChordSymbol} (${progressionChordDetail.noteNames.join(" – ")})`}
                />
              </div>
            )}

            {/* 6. TRANSPOSE WORKSPACE */}
            {tab === "transpose" && transposeProg && (
              <div className="space-y-6">
                <PortalSurface className="p-4 sm:p-8">
                  <div className="flex flex-col justify-between gap-4 border-b border-[var(--jp-border)] pb-5 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="min-w-0">
                      <p className="jp-page-eyebrow">Voice-Matched Transposition</p>
                      <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">
                        Transpose {transposeProg.name}
                      </h2>
                    </div>

                    <select
                      aria-label="Choose a progression to transpose"
                      value={transposeProg.id}
                      onChange={(e) => {
                        setSelectedTransposeProgId(e.target.value);
                        setTransposeSemitones(0);
                      }}
                      className="w-full min-w-0 border border-[var(--jp-border)] bg-[var(--jp-surface-soft)] px-3 py-2 text-sm text-[var(--jp-ink)] sm:w-auto sm:min-w-[240px]"
                    >
                      {data.progressions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.default_key})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
                    {CHROMATIC_SCALES.map((targetNote) => {
                      const delta =
                        (noteToSemitone(targetNote) - noteToSemitone(transposeKeyInfo.root) + 12) % 12;
                      const signedDelta = delta > 6 ? delta - 12 : delta;
                      const isCurrent = transposeSemitones === signedDelta;
                      return (
                        <button
                          key={targetNote}
                          type="button"
                          onClick={() => setTransposeSemitones(signedDelta)}
                          className={`jp-notation rounded-md px-3 py-2 text-xs transition ${
                            isCurrent
                              ? "bg-[var(--jp-copper)] font-semibold text-white"
                              : "border border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                          }`}
                        >
                          {targetNote} {transposeKeyInfo.quality}
                        </button>
                      );
                    })}
                    {transposeSemitones !== 0 && (
                      <PortalButton variant="quiet" size="sm" onClick={() => setTransposeSemitones(0)}>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </PortalButton>
                    )}
                  </div>

                  <div className="mt-6 grid gap-5 md:grid-cols-2">
                    <div className="border-t border-[var(--jp-border)] pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-muted)]">
                        Original Key ({transposeProg.default_key})
                      </p>
                      <p className="jp-notation mt-2 text-sm text-[var(--jp-ink)]">
                        {transposeProg.chords.join(" – ")}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--jp-sage)]/55 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-accent-ink)]">
                        Transposed Key ({currentTransposedKey})
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {transposedProgChords.map((ch, idx) => (
                          <button
                            key={`${ch}-${idx}`}
                            type="button"
                            onClick={() => setTransposedChordPreview(ch)}
                            className={`jp-notation rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                              displayedTransposedChord === ch
                                ? "bg-[var(--jp-copper)] text-white"
                                : "border border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                            }`}
                          >
                            {ch}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </PortalSurface>

                <StudioKeyboardPlayer
                  rootSemitone={noteToSemitone(transposeKeyInfo.root) + transposeSemitones}
                  minor={transposeKeyInfo.quality === "Minor"}
                  highlightedPitches={new Set(transposedChordDetail.pitchClasses)}
                  chordNotesToPreview={transposedChordDetail.pitchClasses}
                  label={`Transposed Sa = ${semitoneToNote(noteToSemitone(transposeKeyInfo.root) + transposeSemitones)} · Showing ${displayedTransposedChord} (${transposedChordDetail.noteNames.join(" – ")})`}
                />
              </div>
            )}

            {/* 7. SOUND ROOM */}
            {tab === "sound-room" && (
              <div className="min-w-0">
                <HarmoniumScalesLibrary />
              </div>
            )}

            {/* 8. PRACTICE & QUIZ */}
            {tab === "practice" && (
              <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
                <PortalSurface className="overflow-hidden">
                  <div className="border-b border-[var(--jp-border)] p-6">
                    <p className="jp-page-eyebrow">Guided Drills</p>
                    <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">
                      Harmonium &amp; Ear Exercises
                    </h2>
                  </div>

                  <div className="divide-y divide-[var(--jp-border)]">
                    {data.exercises.map((ex) => (
                      <div key={ex.id} className="p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[var(--jp-ink)]">{ex.title}</h3>
                          <span className="jp-notation text-xs font-semibold text-[var(--jp-copper-ink)]">
                            {ex.recommended_key} · {ex.recommended_bpm} BPM
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">{ex.instructions}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          {activeExerciseId === ex.id && (
                            <span
                              className="jp-notation text-xs font-semibold text-[var(--jp-ink)]"
                              role="timer"
                              aria-label="Exercise practice time"
                            >
                              {Math.floor(exerciseElapsedSeconds / 60).toString().padStart(2, "0")}:
                              {(exerciseElapsedSeconds % 60).toString().padStart(2, "0")} elapsed
                            </span>
                          )}
                          <PortalButton
                            variant={activeExerciseId === ex.id ? "primary" : "secondary"}
                            size="sm"
                            disabled={
                              (activeExerciseId !== null && activeExerciseId !== ex.id) ||
                              savedExerciseIds.includes(ex.id)
                            }
                            onClick={() => {
                              if (activeExerciseId !== ex.id) {
                                setExerciseElapsedSeconds(0);
                                setExerciseStartedAt(Date.now());
                                setActiveExerciseId(ex.id);
                                return;
                              }
                              const seconds = Math.max(1, exerciseElapsedSeconds);
                              void logPracticeSession(
                                "practice_quiz",
                                "exercise",
                                ex.id,
                                ex.title,
                                ex.recommended_key,
                                undefined,
                                seconds,
                              ).then((saved) => {
                                if (!saved) return;
                                setSavedExerciseIds((previous) => [...previous, ex.id]);
                                setExerciseElapsedSeconds(seconds);
                                setExerciseStartedAt(null);
                                setActiveExerciseId(null);
                              });
                            }}
                          >
                            <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                            {savedExerciseIds.includes(ex.id)
                              ? "Practice Complete"
                              : activeExerciseId === ex.id
                                ? "Finish Drill"
                                : activeExerciseId
                                  ? "Another Exercise Active"
                                  : "Start Exercise"}
                          </PortalButton>
                        </div>
                      </div>
                    ))}
                  </div>
                </PortalSurface>

                <div className="space-y-6">
                  <PortalSurface className="p-6">
                    <p className="jp-page-eyebrow">Quick Check</p>
                    <h2 className="mt-1 font-serif text-xl text-[var(--jp-ink)]">
                      Chord Quality Identification
                    </h2>
                    <p className="mt-2 text-sm text-[var(--jp-muted)]">
                      Which notes form the <strong>D Minor</strong> triad?
                    </p>
                    <div className="mt-4 space-y-2">
                      {["D – F# – A", "D – F – A", "D – G – A", "C – E – G"].map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setQuizAnswer(option);
                            const correct = option === "D – F – A";
                            setQuizFeedback(
                              correct
                                ? "Correct! D (Root), F (Minor 3rd), A (5th) forms D Minor."
                                : "Not quite — lowering F# by a semitone to F creates D Minor (D – F – A).",
                            );
                            void logPracticeSession(
                              "practice_quiz",
                              "studio_drill",
                              "d-minor-triad",
                              "Chord Quality Quiz: D Minor",
                              "D Minor",
                              correct ? 100 : 0,
                            );
                          }}
                          className={`jp-notation block w-full rounded-lg border px-4 py-3 text-left text-xs font-semibold transition ${
                            quizAnswer === option
                              ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]/55 text-[var(--jp-ink)]"
                              : "border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    {quizFeedback && (
                      <PortalBanner tone={quizAnswer === "D – F – A" ? "success" : "warning"} className="mt-4 text-xs">
                        {quizFeedback}
                      </PortalBanner>
                    )}
                  </PortalSurface>

                  {data.authenticated ? (
                    <PortalSurface className="p-6">
                      <p className="jp-page-eyebrow">Recent Sessions</p>
                      <div className="mt-4 divide-y divide-[var(--jp-border)]">
                        {data.history.slice(0, 8).map((h) => (
                          <div key={h.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                            <span className="truncate font-medium text-[var(--jp-ink)]">{h.title}</span>
                            <span className="jp-notation shrink-0 text-[var(--jp-muted)]">
                              {h.musical_key || h.studio_section}
                            </span>
                          </div>
                        ))}
                        {data.history.length === 0 && (
                          <PortalEmptyState
                            title="No saved sessions yet"
                            description="Start an exercise above to build your studio log."
                          />
                        )}
                      </div>
                    </PortalSurface>
                  ) : (
                    <PortalSurface className="p-6">
                      <p className="jp-page-eyebrow">Course Companion</p>
                      <h3 className="mt-1 font-serif text-xl text-[var(--jp-ink)]">
                        Looking for Kirtan Guides?
                      </h3>
                      <p className="mt-2 text-sm text-[var(--jp-muted)]">
                        Full kirtan lyric sheets, chord cues, and songbooks are inside the 108 Harmonium Course student portal.
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <PortalLinkButton href="/student/kirtan-guide" variant="primary" size="sm">
                          Open Kirtan Guide
                        </PortalLinkButton>
                        <PortalLinkButton href="/sound-of-devotion/recorded-foundation" variant="secondary" size="sm">
                          Explore Course
                        </PortalLinkButton>
                      </div>
                    </PortalSurface>
                  )}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function PracticeStudioPage() {
  return (
    <Suspense
      fallback={
        <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] px-6 pt-28 pb-16">
          <div className="mx-auto max-w-6xl">
            <PortalLoadingSkeleton rows={4} />
          </div>
        </div>
      }
    >
      <PublicPracticeStudioContent />
    </Suspense>
  );
}
