"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ListMusic,
  Music,
  RotateCcw,
  Search,
  Star,
} from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";
import {
  extractKeyRootAndQuality,
  getChordNotes,
  noteToSemitone,
  semitoneToNote,
  transposeChordSymbol,
} from "@/lib/student/musicTheory";
import type { KirtanRecord } from "@/lib/student/catalogData";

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

type KirtanGuideApiResponse = {
  mode: "local_preview" | "authenticated";
  profile: { fullName: string; avatarUrl: string | null };
  enrolled: boolean;
  kirtans: KirtanRecord[];
  favorites: Array<{ item_type: string; item_id: string }>;
};

function KirtanGuideContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [data, setData] = useState<KirtanGuideApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [keyFilter, setKeyFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [tempoFilter, setTempoFilter] = useState("all");
  const [selectedKirtanId, setSelectedKirtanId] = useState(
    searchParams.get("song") || "om-gan-ganapataye",
  );
  const [transposeSemitones, setTransposeSemitones] = useState(0);
  const [activeChordSymbol, setActiveChordSymbol] = useState("C");
  const [mobileBrowserOpen, setMobileBrowserOpen] = useState(false);

  const loadKirtanGuides = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const res = await studentApiFetch("/api/student/studio", { signal }, { ttlMs: 20_000 });
      if (res.status === 401) {
        router.push("/auth/login?next=/student/kirtan-guide");
        return;
      }
      const payload = (await res.json()) as KirtanGuideApiResponse & { error?: string };
      if (!res.ok) {
        setError(payload.error || "Unable to load Kirtan Guide.");
        return;
      }
      setData(payload);
      if (payload.kirtans.length > 0) {
        setSelectedKirtanId((prev) =>
          payload.kirtans.some((k) => k.id === prev) ? prev : payload.kirtans[0].id,
        );
      }
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError("Network error while loading Kirtan Guide.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Load course kirtan guides once on mount.
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadKirtanGuides(controller.signal);
    return () => controller.abort();
  }, [loadKirtanGuides]);

  const selectedKirtan = useMemo(() => {
    if (!data?.kirtans.length) return null;
    return data.kirtans.find((k) => k.id === selectedKirtanId) || data.kirtans[0];
  }, [data, selectedKirtanId]);

  const kirtanKeyInfo = useMemo(() => {
    if (!selectedKirtan) return { root: "C", quality: "Major" as const };
    return extractKeyRootAndQuality(selectedKirtan.original_key);
  }, [selectedKirtan]);

  const currentTransposedKey = useMemo(() => {
    const newRoot = semitoneToNote(noteToSemitone(kirtanKeyInfo.root) + transposeSemitones);
    return `${newRoot} ${kirtanKeyInfo.quality}`;
  }, [kirtanKeyInfo, transposeSemitones]);

  const kirtanUniqueChords = useMemo(() => {
    if (!selectedKirtan) return ["C"];
    const chords: string[] = [];
    for (const line of selectedKirtan.lyrics) {
      for (const seg of line.segments) {
        if (seg.chord) {
          const transposed = transposeChordSymbol(seg.chord, transposeSemitones);
          if (!chords.includes(transposed)) chords.push(transposed);
        }
      }
    }
    return chords.length ? chords : [kirtanKeyInfo.root];
  }, [selectedKirtan, transposeSemitones, kirtanKeyInfo]);

  const filteredKirtans = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.kirtans.filter(
      (k) =>
        (levelFilter === "all" || k.level === levelFilter) &&
        (keyFilter === "all" || k.original_key === keyFilter) &&
        (categoryFilter === "all" || k.deity_category === categoryFilter) &&
        (tempoFilter === "all" || k.tempo === tempoFilter) &&
        (!q ||
          k.title.toLowerCase().includes(q) ||
          k.deity_category.toLowerCase().includes(q) ||
          k.original_key.toLowerCase().includes(q) ||
          k.tempo.toLowerCase().includes(q)),
    );
  }, [data, searchQuery, levelFilter, keyFilter, categoryFilter, tempoFilter]);

  const kirtanLevels = useMemo(
    () => [...new Set(data?.kirtans.map((k) => k.level) ?? [])].sort(),
    [data],
  );
  const kirtanKeys = useMemo(
    () => [...new Set(data?.kirtans.map((k) => k.original_key) ?? [])].sort(),
    [data],
  );
  const kirtanCategories = useMemo(
    () => [...new Set(data?.kirtans.map((k) => k.deity_category) ?? [])].sort(),
    [data],
  );
  const kirtanTempos = useMemo(
    () => [...new Set(data?.kirtans.map((k) => k.tempo) ?? [])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [data],
  );

  const toggleFavorite = async (itemId: string) => {
    const res = await studentApiFetch("/api/student/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_favorite", itemType: "kirtan", itemId }),
    });
    if (res.ok) {
      setData((prev) => {
        if (!prev) return prev;
        const exists = prev.favorites.some((f) => f.item_type === "kirtan" && f.item_id === itemId);
        const nextFavs = exists
          ? prev.favorites.filter((f) => !(f.item_type === "kirtan" && f.item_id === itemId))
          : [...prev.favorites, { item_type: "kirtan", item_id: itemId }];
        return { ...prev, favorites: nextFavs };
      });
    }
  };

  const logKirtanPractice = async (itemId: string, title: string, musicalKey: string) => {
    setStatusNotice("");
    try {
    const res = await studentApiFetch("/api/student/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_practice",
          studioSection: "kirtans",
          itemType: "kirtan",
          itemId,
          title,
          musicalKey,
          durationSeconds: 0,
        }),
      });
      if (!res.ok) {
        setStatusNotice("Practice could not be saved. Please try again.");
        return;
      }
      setStatusNotice(`Logged "${title}" to your Practice History.`);
    } catch {
      setStatusNotice("Practice could not be saved. Check your connection and try again.");
    }
  };

  const downloadKirtanPdf = async (kirtanId: string) => {
    setStatusNotice("");
    const res = await studentApiFetch("/api/student/resources/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "kirtan", resourceId: kirtanId }),
    });
    const payload = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !payload.url) {
      setStatusNotice(payload.error || "Kirtan PDF download unavailable.");
      return;
    }
    window.open(payload.url, "_blank", "noopener,noreferrer");
  };

  const displayedActiveChordSymbol = kirtanUniqueChords.includes(activeChordSymbol)
    ? activeChordSymbol
    : kirtanUniqueChords[0] || "C";
  const activeChordNotes = useMemo(() => getChordNotes(displayedActiveChordSymbol), [displayedActiveChordSymbol]);

  const isFavKirtan = (id: string) =>
    Boolean(data?.favorites.some((f) => f.item_type === "kirtan" && f.item_id === id));

  return (
    <StudentShell
      studentName={data?.profile.fullName || "Student"}
      avatarUrl={data?.profile.avatarUrl || undefined}
      mode={data?.mode || "authenticated"}
      pageContext="Kirtan Guide"
      headerSubtitle="Module 05 Companion · Devotional Lyrics, Chords & Transposition"
    >
      <div className="space-y-8">
        <PortalPageHeading
          eyebrow="108 Harmonium Course · Kirtan Guide"
          title="Kirtan Guide"
          description="Follow course kirtan lyrics, chord progressions, translations, and harmonium fingerings in a vocal key that fits your voice."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <PortalBadge variant={data?.enrolled ? "sage" : "copper"}>
                {data?.enrolled ? "Course Kirtan Access" : "Preview Access"}
              </PortalBadge>
              <PortalLinkButton href="/student/library" variant="secondary" size="sm">
                My Library
              </PortalLinkButton>
            </div>
          }
        />

        {statusNotice && (
          <PortalBanner tone="success" icon={<CheckCircle2 className="h-4 w-4 text-[var(--jp-accent)]" />}>
            {statusNotice}
          </PortalBanner>
        )}

        {loading ? (
          <PortalLoadingSkeleton rows={4} />
        ) : error ? (
          <PortalBanner tone="danger">{error}</PortalBanner>
        ) : data ? (
          data.kirtans.length === 0 ? (
            <PortalEmptyState
              icon={<Music className="h-5 w-5" />}
              title="No kirtan guides available"
              description="Enroll in the 108 Harmonium Course to unlock the complete Kirtan Guide collection."
              action={
                <PortalLinkButton href="/sound-of-devotion/recorded-foundation" variant="primary" size="sm">
                  View Course
                </PortalLinkButton>
              }
            />
          ) : (
            <div className="grid min-w-0 gap-5 lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-7">
              <div className="lg:hidden">
                <PortalButton
                  variant="secondary"
                  className="w-full justify-between"
                  aria-expanded={mobileBrowserOpen}
                  onClick={() => setMobileBrowserOpen((o) => !o)}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    <ListMusic className="h-4 w-4 shrink-0 text-[var(--jp-copper-ink)]" />
                    <span className="truncate">
                      {selectedKirtan ? selectedKirtan.title : "Browse Kirtans"} ({filteredKirtans.length})
                    </span>
                  </span>
                  {mobileBrowserOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--jp-muted)]" />
                  )}
                </PortalButton>
              </div>

              <PortalSurface
                className={`min-w-0 overflow-hidden lg:sticky lg:top-20 lg:block lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto ${
                  mobileBrowserOpen ? "block" : "hidden lg:block"
                }`}
              >
                <div className="border-b border-[var(--jp-border)] p-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--jp-muted)]" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search kirtan, deity, key..."
                      aria-label="Search kirtans by title, deity, key or tempo"
                      className="w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] py-2 pl-9 pr-3 text-xs focus:border-[var(--jp-accent)] focus:outline-none"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <label className="sr-only" htmlFor="kg-level-filter">Filter kirtans by level</label>
                    <select
                      id="kg-level-filter"
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                      className="min-w-0 border border-[var(--jp-border)] px-2 text-xs"
                    >
                      <option value="all">All levels</option>
                      {kirtanLevels.map((level) => <option key={level} value={level}>{level}</option>)}
                    </select>
                    <label className="sr-only" htmlFor="kg-key-filter">Filter kirtans by key</label>
                    <select
                      id="kg-key-filter"
                      value={keyFilter}
                      onChange={(e) => setKeyFilter(e.target.value)}
                      className="min-w-0 border border-[var(--jp-border)] px-2 text-xs"
                    >
                      <option value="all">All keys</option>
                      {kirtanKeys.map((key) => <option key={key} value={key}>{key}</option>)}
                    </select>
                    <label className="sr-only" htmlFor="kg-category-filter">Filter kirtans by category</label>
                    <select
                      id="kg-category-filter"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="min-w-0 border border-[var(--jp-border)] px-2 text-xs"
                    >
                      <option value="all">All traditions</option>
                      {kirtanCategories.map((category) => <option key={category} value={category}>{category}</option>)}
                    </select>
                    <label className="sr-only" htmlFor="kg-tempo-filter">Filter kirtans by tempo</label>
                    <select
                      id="kg-tempo-filter"
                      value={tempoFilter}
                      onChange={(e) => setTempoFilter(e.target.value)}
                      className="min-w-0 border border-[var(--jp-border)] px-2 text-xs"
                    >
                      <option value="all">All tempos</option>
                      {kirtanTempos.map((tempo) => <option key={tempo} value={tempo}>{tempo}</option>)}
                    </select>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-[var(--jp-muted)]" aria-live="polite">
                    <span className="jp-notation">
                      {filteredKirtans.length} {filteredKirtans.length === 1 ? "kirtan" : "kirtans"}
                    </span>
                    {(searchQuery || levelFilter !== "all" || keyFilter !== "all" || categoryFilter !== "all" || tempoFilter !== "all") && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setLevelFilter("all");
                          setKeyFilter("all");
                          setCategoryFilter("all");
                          setTempoFilter("all");
                        }}
                        className="font-semibold text-[var(--jp-accent)] hover:underline"
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-[var(--jp-border)]">
                  {filteredKirtans.map((k) => {
                    const active = selectedKirtan?.id === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          setSelectedKirtanId(k.id);
                          setTransposeSemitones(0);
                          setMobileBrowserOpen(false);
                        }}
                        aria-pressed={active}
                        aria-label={`${k.title}, ${k.level}, ${k.deity_category}, ${k.original_key}, ${k.tempo}${isFavKirtan(k.id) ? ", favourite" : ""}`}
                        className={`w-full px-4 py-3.5 text-left transition-colors ${
                          active
                            ? "border-l-[3px] border-[var(--jp-accent)] bg-[var(--jp-sage)]/55"
                            : "hover:bg-[var(--jp-surface-soft)]/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--jp-ink)]">{k.title}</span>
                          {isFavKirtan(k.id) && (
                            <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-[var(--jp-copper)] text-[var(--jp-copper-ink)]" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[var(--jp-muted)]">
                          {k.deity_category} · <span className="jp-notation">{k.original_key}</span> · {k.tempo}
                        </p>
                      </button>
                    );
                  })}
                  {filteredKirtans.length === 0 && (
                    <p className="px-4 py-8 text-center text-xs text-[var(--jp-muted)]">
                      No kirtans match these filters.
                    </p>
                  )}
                </div>
              </PortalSurface>

              {selectedKirtan && (
                <div className="min-w-0 space-y-6">
                  <PortalSurface className="p-4 sm:p-8">
                    <div className="flex flex-col justify-between gap-4 border-b border-[var(--jp-border)] pb-5 sm:flex-row sm:flex-wrap sm:items-start sm:pb-6">
                      <div className="flex items-start gap-3.5 sm:gap-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={selectedKirtan.cover_image || "/course_images/justprem-kirtan.png"}
                          alt={selectedKirtan.title}
                          className="h-16 w-16 shrink-0 rounded-lg object-cover sm:h-20 sm:w-20"
                        />
                        <div className="min-w-0">
                          <p className="jp-page-eyebrow">
                            {selectedKirtan.level} · {selectedKirtan.deity_category}
                          </p>
                          <h2 className="mt-1 font-serif text-xl text-[var(--jp-ink)] sm:text-3xl">
                            {selectedKirtan.title}
                          </h2>
                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--jp-muted)]">
                            Original <strong className="jp-notation text-[var(--jp-ink)]">{selectedKirtan.original_key}</strong> ·
                            Suggested <strong className="jp-notation text-[var(--jp-ink)]">{selectedKirtan.learning_key}</strong> ·
                            Tempo {selectedKirtan.tempo}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <PortalButton
                          variant="secondary"
                          size="sm"
                          onClick={() => void toggleFavorite(selectedKirtan.id)}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              isFavKirtan(selectedKirtan.id)
                                ? "fill-[var(--jp-copper)] text-[var(--jp-copper-ink)]"
                                : "text-[var(--jp-muted)]"
                            }`}
                          />
                          {isFavKirtan(selectedKirtan.id) ? "Saved" : "Favourite"}
                        </PortalButton>

                        {selectedKirtan.pdf_storage_path && (
                          <PortalButton
                            variant="secondary"
                            size="sm"
                            onClick={() => void downloadKirtanPdf(selectedKirtan.id)}
                          >
                            <Download className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                            Lead Sheet PDF
                          </PortalButton>
                        )}

                        <PortalButton
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            void logKirtanPractice(selectedKirtan.id, selectedKirtan.title, currentTransposedKey)
                          }
                        >
                          Log Practice
                        </PortalButton>
                      </div>
                    </div>

                    {selectedKirtan.audio_url && (
                      <div className="mt-5 border-b border-[var(--jp-border)] pb-5">
                        <label className="mb-2 block text-xs font-semibold text-[var(--jp-ink)]" htmlFor="kirtan-reference-audio">
                          Reference recording
                        </label>
                        <audio
                          id="kirtan-reference-audio"
                          controls
                          preload="none"
                          src={selectedKirtan.audio_url}
                          aria-label={`Reference recording for ${selectedKirtan.title}`}
                          className="h-10 w-full"
                        >
                          Your browser does not support audio playback.
                        </audio>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--jp-surface-soft)] px-4 py-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-[var(--jp-ink)]">
                          Active Key: <strong className="jp-notation">{currentTransposedKey}</strong>
                        </span>
                        {transposeSemitones !== 0 && (
                          <PortalBadge variant="copper">
                            {transposeSemitones > 0 ? `+${transposeSemitones}` : transposeSemitones} st
                          </PortalBadge>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PortalButton variant="secondary" size="sm" onClick={() => setTransposeSemitones((s) => s - 1)}>
                          −1 Semitone
                        </PortalButton>
                        <PortalButton variant="secondary" size="sm" onClick={() => setTransposeSemitones((s) => s + 1)}>
                          +1 Semitone
                        </PortalButton>
                        {transposeSemitones !== 0 && (
                          <PortalButton variant="quiet" size="sm" onClick={() => setTransposeSemitones(0)}>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reset
                          </PortalButton>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[var(--jp-muted)]">
                        Tap chord for keyboard fingerings:
                      </span>
                      {kirtanUniqueChords.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setActiveChordSymbol(ch)}
                          className={`jp-notation rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                            displayedActiveChordSymbol === ch
                              ? "bg-[var(--jp-copper)] text-white"
                              : "border border-[var(--jp-border)] bg-[var(--jp-surface-soft)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>

                    <div className="mt-6 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                      {selectedKirtan.lyrics.map((line) => (
                        <div key={line.line_order} className="py-5">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--jp-muted)]">
                            {line.stanza_label}
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-x-2.5 gap-y-3">
                            {line.segments.map((seg, sIdx) => {
                              const transposed = seg.chord
                                ? transposeChordSymbol(seg.chord, transposeSemitones)
                                : null;
                              return (
                                <span key={sIdx} className="inline-flex flex-col">
                                  <button
                                    type="button"
                                    onClick={() => transposed && setActiveChordSymbol(transposed)}
                                    className="jp-notation text-left text-xs font-semibold text-[var(--jp-copper-ink)] hover:underline"
                                  >
                                    {transposed || "\u00A0"}
                                  </button>
                                  <span className="font-serif text-lg text-[var(--jp-ink)]">
                                    {seg.text}
                                  </span>
                                </span>
                              );
                            })}
                          </div>
                          <p className="mt-2.5 text-xs italic text-[var(--jp-muted)]">{line.phonetic_line}</p>
                          <p className="mt-1 text-sm text-[var(--jp-ink)]">{line.translation_line}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-2 grid gap-6 border-t border-[var(--jp-border)] pt-5 text-sm sm:grid-cols-2">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-muted)]">Meaning</p>
                        <p className="mt-1.5 leading-relaxed text-[var(--jp-ink)]">{selectedKirtan.meaning}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-muted)]">Practice Focus</p>
                        <p className="mt-1.5 leading-relaxed text-[var(--jp-ink)]">{selectedKirtan.description}</p>
                      </div>
                    </div>
                  </PortalSurface>

                  <StudioKeyboardPlayer
                    rootSemitone={noteToSemitone(kirtanKeyInfo.root) + transposeSemitones}
                    highlightedPitches={new Set(activeChordNotes.pitchClasses)}
                    chordNotesToPreview={activeChordNotes.pitchClasses}
                    label={`Harmonium Keyboard · ${displayedActiveChordSymbol} (${activeChordNotes.noteNames.join(" – ")})`}
                  />
                </div>
              )}
            </div>
          )
        ) : null}
      </div>
    </StudentShell>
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
