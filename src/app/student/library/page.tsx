"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, Copy, FileText, Heart, MessageCircleQuestion, Music2, Pencil, Plus, Save, Search, Star, Trash2 } from "lucide-react";
import { ChordRequestForm, EMPTY_WISH, type ChordWish } from "@/components/library/ChordRequestForm";
import { Playlists } from "@/components/library/Playlists";
import { EMPTY_SONG, SongEditor, type SongDraft } from "@/components/library/SongEditor";
import { SongImport } from "@/components/library/SongImport";
import { SongSheet } from "@/components/library/SongSheet";
import { PdfDialog } from "@/components/student/PdfDialog";
import type { CoursePdf } from "@/components/student/PdfViewer";
import { PortalDialog } from "@/components/student/PortalDialog";
import { PortalBanner, PortalButton, PortalEmptyState, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading, PortalSurface } from "@/components/student/PortalUI";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import type { LibraryData, LibrarySong, SaveLibrary } from "@/lib/student/libraryTypes";
import { displayChord } from "@/lib/student/musicTheory";

const PREVIEW_KEY = "jp-student-library-preview-v2";
const ICON_BUTTON = "inline-flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]";
const FIELD = "min-h-11 min-w-0 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-base text-[var(--jp-ink)]";

/** Without an account, on the developer's own computer, the library lives in the browser. */
function withPreview(data: LibraryData): LibraryData {
  try {
    return { ...data, ...(JSON.parse(window.localStorage.getItem(PREVIEW_KEY) ?? "{}") as Partial<LibraryData>) };
  } catch {
    return data;
  }
}

type Window = { kind: "song"; id: string } | { kind: "edit"; id: string | null; song: SongDraft } | { kind: "import" } | { kind: "ask"; wish: ChordWish } | null;

const fieldsOf = (song: SongDraft) => ({
  title: song.title,
  musicalKey: song.musical_key,
  lyrics: song.lyrics,
  melodyNotes: song.melody_notes,
  chordCues: song.chord_cues,
  tags: song.tags,
  notes: song.notes,
  sourceUrl: song.source_url ?? "",
});

const newSong = (song: SongDraft, part: Partial<LibrarySong> = {}): LibrarySong => {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), song_kind: "personal", source_kirtan_id: null, is_pinned: false, created_at: now, updated_at: now, ...song, ...part };
};

export default function StudentLibraryPage() {
  const router = useRouter();
  const [data, setData] = useState<LibraryData | null>(null);
  const [busy, setBusy] = useState(false);
  const [openPdf, setOpenPdf] = useState<CoursePdf | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Window>(null);
  const [kirtanId, setKirtanId] = useState("");

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await studentApiFetch("/api/student/library", { signal });
      if (response.status === 401) return router.push("/auth/login?next=/student/library");
      const answer = (await response.json()) as LibraryData & { error?: string };
      if (!response.ok) return setError(answer.error || "Your Library could not be loaded. Please reload the page.");
      setData(answer.mode === "local_preview" ? withPreview(answer) : answer);
    } catch {
      if (!signal?.aborted) setError("Your Library could not be loaded. Please check your connection.");
    }
  }, [router]);

  useEffect(() => {
    const controller = new AbortController();
    // Fetching remote state is the page's external synchronization point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const save: SaveLibrary = async (body, preview, said = "Saved to your Library.") => {
    if (!data) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (data.mode === "local_preview") {
        const next = preview(data);
        setData(next);
        window.localStorage.setItem(PREVIEW_KEY, JSON.stringify({ songs: next.songs, setlists: next.setlists }));
      } else {
        const response = await studentApiFetch("/api/student/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const answer = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(answer.error);
        await refresh();
      }
      setNotice(said);
      return true;
    } catch (cause) {
      setError((cause instanceof Error && cause.message) || "This could not be saved. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const changeSong = (id: string, part: Partial<LibrarySong>) => (now: LibraryData) => ({ ...now, songs: now.songs.map((song) => (song.id === id ? { ...song, ...part } : song)) });
  const withoutSong = (id: string) => (now: LibraryData) => ({ ...now, songs: now.songs.filter((song) => song.id !== id) });

  const saveSong = async (id: string | null, song: SongDraft) => {
    const saved = id
      ? await save({ action: "update_song", id, ...fieldsOf(song) }, changeSong(id, song))
      : await save({ action: "create_song", ...fieldsOf(song) }, (now) => ({ ...now, songs: [newSong(song), ...now.songs] }));
    if (saved) setOpen(null);
  };

  const saveArrangement = async (event: React.FormEvent) => {
    event.preventDefault();
    const kirtan = data?.kirtans.find((item) => item.id === kirtanId);
    if (!kirtan) return;
    const saved = await save(
      { action: "save_arrangement", sourceKirtanId: kirtan.id, title: kirtan.title },
      (now) => ({ ...now, songs: [newSong({ ...EMPTY_SONG, title: kirtan.title, musical_key: kirtan.learning_key }, { song_kind: "arrangement", source_kirtan_id: kirtan.id }), ...now.songs] }),
    );
    if (saved) setKirtanId("");
  };

  const pin = (song: LibrarySong) => save({ action: "pin_song", id: song.id, pinned: !song.is_pinned }, changeSong(song.id, { is_pinned: !song.is_pinned }), song.is_pinned ? "No longer pinned." : "Pinned.");

  const found = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    return (data?.songs ?? []).filter((song) => [song.title, song.musical_key, ...song.tags].join(" ").toLowerCase().includes(wanted));
  }, [data, query]);
  const own = found.filter((song) => song.song_kind === "personal");
  const arrangements = found.filter((song) => song.song_kind === "arrangement");
  const starred = data?.kirtans.filter((kirtan) => data.favorites.some((favorite) => favorite.item_id === kirtan.id)) ?? [];
  const pinned = data?.songs.filter((song) => song.is_pinned) ?? [];
  const shownSong = open?.kind === "song" ? data?.songs.find((song) => song.id === open.id) : undefined;

  const songRow = (song: LibrarySong) => (
    <li key={song.id} className="flex flex-wrap items-center gap-x-3 py-2">
      <button type="button" onClick={() => setOpen({ kind: "song", id: song.id })} className="min-h-11 min-w-0 flex-1 basis-44 cursor-pointer text-left">
        <span className="block truncate font-semibold text-[var(--jp-ink)]">{song.title}</span>
        <span className="block truncate text-sm text-[var(--jp-muted)]">Key {displayChord(song.musical_key)}{song.tags.length > 0 && ` · ${song.tags.join(", ")}`}</span>
      </button>
      <span className="flex">
        <button type="button" aria-pressed={song.is_pinned} aria-label={`Pin ${song.title}`} onClick={() => void pin(song)} className={ICON_BUTTON}>
          <Star aria-hidden="true" className={`h-4 w-4 ${song.is_pinned ? "fill-[var(--jp-copper)] text-[var(--jp-copper-ink)]" : ""}`} />
        </button>
        <button type="button" aria-label={`Edit ${song.title}`} onClick={() => setOpen({ kind: "edit", id: song.id, song })} className={ICON_BUTTON}><Pencil aria-hidden="true" className="h-4 w-4" /></button>
        <button type="button" aria-label={`Copy ${song.title}`} onClick={() => void save({ action: "duplicate_song", id: song.id }, (now) => ({ ...now, songs: [newSong(song, { id: crypto.randomUUID(), title: `${song.title} (copy)`, song_kind: song.song_kind }), ...now.songs] }))} className={ICON_BUTTON}><Copy aria-hidden="true" className="h-4 w-4" /></button>
        <button type="button" aria-label={`Archive ${song.title}`} onClick={() => void save({ action: "archive_song", id: song.id }, withoutSong(song.id), "The song is in the archive.")} className={ICON_BUTTON}><Archive aria-hidden="true" className="h-4 w-4" /></button>
        <button
          type="button"
          aria-label={`Delete ${song.title}`}
          onClick={() => {
            if (window.confirm(`Delete “${song.title}” from your Library? This cannot be undone.`)) void save({ action: "delete_song", id: song.id }, withoutSong(song.id), "Deleted.");
          }}
          className={ICON_BUTTON}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </button>
      </span>
    </li>
  );

  return (
    <StudentShell studentName={data?.profile?.fullName || "Student"} avatarUrl={data?.profile?.avatarUrl} mode={data?.mode || "authenticated"} pageContext="Personal Library">
      <div className="space-y-6">
        <PortalPageHeading
          title="My Library"
          description="Your own songbook: your songs, your keys and your playlists."
          actions={
            <>
              <PortalButton variant="secondary" onClick={() => setOpen({ kind: "import" })}><FileText aria-hidden="true" className="h-4 w-4" /> Import song text</PortalButton>
              <PortalButton variant="secondary" onClick={() => setOpen({ kind: "ask", wish: EMPTY_WISH })}><MessageCircleQuestion aria-hidden="true" className="h-4 w-4" /> Ask for chords</PortalButton>
              <PortalButton variant="primary" onClick={() => setOpen({ kind: "edit", id: null, song: EMPTY_SONG })}><Plus aria-hidden="true" className="h-4 w-4" /> New song</PortalButton>
            </>
          }
        />

        {notice && <PortalBanner tone="success">{notice}</PortalBanner>}
        {error && <PortalBanner tone="danger">{error}</PortalBanner>}

        {!data ? (
          !error && <PortalLoadingSkeleton rows={4} />
        ) : (
          <>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <PortalSurface as="section" aria-label="My songs" className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-serif text-2xl text-[var(--jp-ink)]">My songs</h2>
                  <Music2 aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                </div>
                {data.songs.length > 0 && (
                  <label className="relative mt-4 block">
                    <span className="sr-only">Search your library</span>
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--jp-muted)]" />
                    <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search" className={`${FIELD} w-full !pl-9`} />
                  </label>
                )}
                {own.length > 0 ? (
                  <ul className="mt-3 divide-y divide-[var(--jp-border)]">{own.map(songRow)}</ul>
                ) : (
                  <p className="mt-4 text-base leading-7 text-[var(--jp-muted)]">
                    {query ? "No song with that name." : "Your songbook is ready. Write down the first song you love, or open the Kirtan Guide and save one from there."}
                  </p>
                )}
              </PortalSurface>

              <PortalSurface as="section" aria-label="My arrangements" className="p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">My arrangements</h2>
                    <p className="mt-1 text-sm text-[var(--jp-muted)]">Your own key and chords of a kirtan. The original stays as it is.</p>
                  </div>
                  <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                </div>
                {data.kirtans.length > 0 && (
                  <form onSubmit={(event) => void saveArrangement(event)} className="mt-4 flex gap-2">
                    <select required value={kirtanId} onChange={(event) => setKirtanId(event.target.value)} aria-label="Choose a kirtan" className={`${FIELD} flex-1`}>
                      <option value="">Choose a kirtan</option>
                      {data.kirtans.map((kirtan) => <option key={kirtan.id} value={kirtan.id}>{kirtan.title}</option>)}
                    </select>
                    <PortalButton type="submit" variant="secondary" disabled={busy || !kirtanId}><Save aria-hidden="true" className="h-4 w-4" /> Save</PortalButton>
                  </form>
                )}
                {arrangements.length > 0 && <ul className="mt-3 divide-y divide-[var(--jp-border)]">{arrangements.map(songRow)}</ul>}
              </PortalSurface>
            </div>

            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Playlists data={data} busy={busy} save={save} onOpenSong={(id) => setOpen({ kind: "song", id })} onAsk={(wish) => setOpen({ kind: "ask", wish })} />

              <div className="space-y-6">
                <PortalSurface as="section" aria-label="Pinned favourites" className="p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Pinned favourites</h2>
                    <Heart aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
                  </div>
                  {pinned.length + starred.length === 0 ? (
                    <div className="mt-3">
                      <PortalEmptyState
                        title="Nothing pinned yet"
                        description="Tap the star beside a song here, or beside a kirtan in the Kirtan Guide."
                        action={<PortalLinkButton href="/student/kirtan-guide" variant="secondary" size="sm">Open the Kirtan Guide</PortalLinkButton>}
                      />
                    </div>
                  ) : (
                    <ul className="mt-3 divide-y divide-[var(--jp-border)]">
                      {pinned.map((song) => (
                        <li key={song.id}>
                          <button type="button" onClick={() => setOpen({ kind: "song", id: song.id })} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 text-left text-[var(--jp-ink)] hover:underline">
                            {song.title} <span className="jp-notation text-sm text-[var(--jp-muted)]">{displayChord(song.musical_key)}</span>
                          </button>
                        </li>
                      ))}
                      {starred.map((kirtan) => (
                        <li key={kirtan.id}>
                          <Link href={`/student/kirtan-guide?song=${encodeURIComponent(kirtan.id)}`} className="flex min-h-12 items-center justify-between gap-3 text-[var(--jp-ink)] hover:underline">
                            {kirtan.title} <span className="jp-notation text-sm text-[var(--jp-muted)]">{displayChord(kirtan.learning_key)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </PortalSurface>

                {data.requests.length > 0 && (
                  <PortalSurface as="section" aria-label="Chords from the team" className="p-5 sm:p-6">
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Chords from the team</h2>
                    <ul className="mt-3 divide-y divide-[var(--jp-border)]">
                      {data.requests.map((request) => (
                        <li key={request.id} className="flex min-h-12 items-center justify-between gap-3">
                          <span className="min-w-0 truncate text-[var(--jp-ink)]">{request.title}</span>
                          {request.status === "sent" ? (
                            <button type="button" onClick={() => setOpenPdf({ url: `/api/student/chord-requests/${request.id}`, title: request.title })} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--jp-copper-ink)] hover:underline">
                              <FileText aria-hidden="true" className="h-4 w-4" /> Open the PDF
                            </button>
                          ) : (
                            <span className="shrink-0 text-sm text-[var(--jp-muted)]">{request.status === "working" ? "We are working on it" : "We have your request"}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </PortalSurface>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {open?.kind === "import" && (
        <PortalDialog title="Import song text" onClose={() => setOpen((now) => (now?.kind === "import" ? null : now))}>
          <SongImport onReady={(song) => setOpen({ kind: "edit", id: null, song })} />
        </PortalDialog>
      )}
      {open?.kind === "ask" && (
        <PortalDialog title="Ask for chords" onClose={() => setOpen(null)}>
          <ChordRequestForm wish={open.wish} onSent={() => void refresh()} />
        </PortalDialog>
      )}
      {open?.kind === "edit" && (
        <PortalDialog title={open.id ? "Edit your song" : "New song"} onClose={() => setOpen(null)}>
          <SongEditor song={open.song} busy={busy} onSave={(song) => void saveSong(open.id, song)} onCancel={() => setOpen(null)} />
          {error && <p role="alert" className="mt-3 text-sm text-[var(--jp-danger-text)]">{error}</p>}
        </PortalDialog>
      )}
      {shownSong && (
        <PortalDialog key={shownSong.musical_key} title={shownSong.title} onClose={() => setOpen((now) => (now?.kind === "song" ? null : now))}>
          <SongSheet
            song={shownSong}
            busy={busy}
            onKeep={(musical_key, chord_cues) => {
              const song = { ...shownSong, musical_key, chord_cues };
              void save({ action: "update_song", id: song.id, ...fieldsOf(song) }, changeSong(song.id, { musical_key, chord_cues }));
            }}
            onEdit={() => setOpen({ kind: "edit", id: shownSong.id, song: shownSong })}
          />
        </PortalDialog>
      )}
      {openPdf && <PdfDialog pdf={openPdf} onClose={() => setOpenPdf(null)} />}
    </StudentShell>
  );
}
