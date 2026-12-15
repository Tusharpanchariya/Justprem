"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, Check, ChevronDown, ChevronUp, Copy, FileText, Heart, ListMusic, Music2, Pencil, Plus, Save, Search, Trash2, X } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";

type LibrarySong = {
  id: string;
  title: string;
  song_kind: "personal" | "arrangement";
  source_kirtan_id: string | null;
  musical_key: string;
  lyrics: string;
  melody_notes: string;
  chord_cues: Array<{ line: number; chord: string }>;
  tags: string[];
  notes: string;
  source_url: string | null;
  created_at: string;
  updated_at: string;
};

type Setlist = {
  id: string;
  title: string;
  items: Array<{ id: string; song_id: string; sort_order: number }>;
};

type KirtanOption = { id: string; title: string; slug: string; learning_key: string; cover_image?: string | null };
type LibraryData = {
  mode: "local_preview" | "authenticated";
  profile?: { fullName?: string; avatarUrl?: string | null };
  songs: LibrarySong[];
  setlists: Setlist[];
  favorites: Array<{ item_type: string; item_id: string }>;
  kirtans: KirtanOption[];
};

const LOCAL_LIBRARY_KEY = "jp-student-library-preview-v1";
const EMPTY_DATA: LibraryData = { mode: "authenticated", songs: [], setlists: [], favorites: [], kirtans: [] };

function loadLocalLibrary(kirtans: KirtanOption[], profile?: LibraryData["profile"]): LibraryData {
  try {
    const raw = window.localStorage.getItem(LOCAL_LIBRARY_KEY);
    if (!raw) return { ...EMPTY_DATA, mode: "local_preview", profile, kirtans };
    const saved = JSON.parse(raw) as Pick<LibraryData, "songs" | "setlists">;
    return { ...EMPTY_DATA, mode: "local_preview", profile, kirtans, songs: saved.songs || [], setlists: saved.setlists || [] };
  } catch {
    return { ...EMPTY_DATA, mode: "local_preview", profile, kirtans };
  }
}

function parseChordSheet(source: string) {
  const cues: Array<{ line: number; chord: string }> = [];
  const chordPattern = /^[A-G](?:#|b)?(?:maj|min|m|dim|aug|sus)?(?:2|4|5|6|7|9|11|13)?(?:\/[A-G](?:#|b)?)?$/i;
  const lyrics = source.split(/\r?\n/).map((sourceLine, index) =>
    sourceLine.replace(/\[([^\]]+)\]/g, (marker, rawChord: string) => {
      const chord = rawChord.trim();
      if (!chordPattern.test(chord)) return marker;
      cues.push({ line: index, chord });
      return "";
    }).trimEnd(),
  ).join("\n");
  const rawRoot = cues[0]?.chord.match(/^[A-G](?:#|b)?/i)?.[0];
  const firstRoot = rawRoot ? `${rawRoot[0].toUpperCase()}${rawRoot.slice(1)}` : undefined;
  return { lyrics, cues, suggestedKey: firstRoot || "C" };
}

export default function StudentLibraryPage() {
  const router = useRouter();
  const [data, setData] = useState<LibraryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [songFormOpen, setSongFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importTitle, setImportTitle] = useState("");
  const [importSource, setImportSource] = useState("");
  const [importRightsConfirmed, setImportRightsConfirmed] = useState(false);
  const [importPreview, setImportPreview] = useState<ReturnType<typeof parseChordSheet> | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [songTitle, setSongTitle] = useState("");
  const [songKey, setSongKey] = useState("C");
  const [lyrics, setLyrics] = useState("");
  const [melodyNotes, setMelodyNotes] = useState("");
  const [chordCueText, setChordCueText] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [notes, setNotes] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [arrangementKirtanId, setArrangementKirtanId] = useState("");
  const [arrangementTitle, setArrangementTitle] = useState("");
  const [newSetlistTitle, setNewSetlistTitle] = useState("");
  const [selectedSetlistId, setSelectedSetlistId] = useState("");

  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await studentApiFetch("/api/student/library", { signal }, { ttlMs: 12_000 });
      if (response.status === 401) {
        router.push("/auth/login?next=/student/library");
        return;
      }
      const payload = await response.json() as LibraryData & { error?: string };
      if (!response.ok) {
        setError(payload.error || "Unable to load your Library.");
        return;
      }
      if (payload.mode === "local_preview") {
        setData(loadLocalLibrary(payload.kirtans || [], payload.profile));
      } else {
        setData(payload);
      }
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError("Could not connect to your Library. Please retry.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const controller = new AbortController();
    // Fetching remote state is the page's external synchronization point.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  const filteredSongs = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return data?.songs ?? [];
    return (data?.songs ?? []).filter((song) =>
      [song.title, song.musical_key, song.song_kind, ...song.tags].join(" ").toLowerCase().includes(search),
    );
  }, [data, query]);

  const clearSongForm = () => {
    setEditingId(null);
    setSongTitle("");
    setSongKey("C");
    setLyrics("");
    setMelodyNotes("");
    setChordCueText("");
    setTagsText("");
    setNotes("");
    setSourceUrl("");
    setSongFormOpen(false);
  };

  const savePreview = (songs: LibrarySong[], setlists: Setlist[]) => {
    if (!data) return;
    const next = { ...data, songs, setlists };
    setData(next);
    if (next.mode === "local_preview") {
      window.localStorage.setItem(LOCAL_LIBRARY_KEY, JSON.stringify({ songs, setlists }));
    }
  };

  const perform = async (body: Record<string, unknown>, optimistic?: (current: LibraryData) => LibraryData) => {
    if (!data) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (data.mode === "local_preview") {
        const next = optimistic?.(data) ?? data;
        savePreview(next.songs, next.setlists);
      } else {
        const response = await studentApiFetch("/api/student/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const payload = await response.json() as { error?: string };
        if (!response.ok) throw new Error(payload.error || "Could not save this change.");
        await refresh();
      }
      setNotice("Saved to your Library.");
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this change.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openSong = (song?: LibrarySong) => {
    setEditingId(song?.id ?? null);
    setSongTitle(song?.title ?? "");
    setSongKey(song?.musical_key ?? "C");
    setLyrics(song?.lyrics ?? "");
    setMelodyNotes(song?.melody_notes ?? "");
    setChordCueText((song?.chord_cues ?? []).map((cue) => `${cue.line + 1}:${cue.chord}`).join(", "));
    setTagsText((song?.tags ?? []).join(", "));
    setNotes(song?.notes ?? "");
    setSourceUrl(song?.source_url ?? "");
    setSongFormOpen(true);
  };

  const submitSong = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const chordCues = chordCueText.split(",").map((entry) => {
      const [lineText, chordText] = entry.split(":");
      const line = Number(lineText?.trim());
      const chord = chordText?.trim() || "";
      return Number.isInteger(line) && line > 0 && chord ? { line: line - 1, chord } : null;
    }).filter((cue): cue is { line: number; chord: string } => Boolean(cue));
    const fields = {
      title: songTitle,
      musicalKey: songKey,
      lyrics,
      melodyNotes,
      chordCues,
      tags: tagsText.split(",").map((tag) => tag.trim()).filter(Boolean),
      notes,
      sourceUrl,
    };
    const now = new Date().toISOString();
    const id = editingId || crypto.randomUUID();
    const currentSong = data?.songs.find((song) => song.id === id);
    const previewSong: LibrarySong = {
      id,
      title: songTitle.trim(),
      song_kind: currentSong?.song_kind ?? "personal",
      source_kirtan_id: currentSong?.source_kirtan_id ?? null,
      musical_key: songKey.trim() || "C",
      lyrics,
      melody_notes: melodyNotes,
      chord_cues: chordCues,
      tags: fields.tags,
      notes,
      source_url: sourceUrl || null,
      created_at: currentSong?.created_at ?? now,
      updated_at: now,
    };
    const action = editingId ? "update_song" : "create_song";
    const success = await perform(
      { action, ...(editingId ? { id: editingId } : {}), ...fields },
      (current) => ({
        ...current,
        songs: editingId
          ? current.songs.map((song) => song.id === editingId ? previewSong : song)
          : [previewSong, ...current.songs],
      }),
    );
    if (success) clearSongForm();
  };

  const saveArrangement = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const source = data?.kirtans.find((kirtan) => kirtan.id === arrangementKirtanId);
    if (!source) return;
    const now = new Date().toISOString();
    const song: LibrarySong = {
      id: crypto.randomUUID(),
      title: arrangementTitle.trim() || `${source.title} · My arrangement`,
      song_kind: "arrangement",
      source_kirtan_id: source.id,
      musical_key: source.learning_key,
      lyrics: "",
      melody_notes: "",
      chord_cues: [],
      tags: [],
      notes: "Personal arrangement. The official kirtan remains unchanged.",
      source_url: null,
      created_at: now,
      updated_at: now,
    };
    const success = await perform(
      { action: "save_arrangement", sourceKirtanId: source.id, title: song.title },
      (current) => ({ ...current, songs: [song, ...current.songs] }),
    );
    if (success) setArrangementTitle("");
  };

  const createSetlist = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = newSetlistTitle.trim();
    if (!title) return;
    const setlist: Setlist = { id: crypto.randomUUID(), title, items: [] };
    const success = await perform(
      { action: "create_setlist", title },
      (current) => ({ ...current, setlists: [setlist, ...current.setlists] }),
    );
    if (success) {
      setNewSetlistTitle("");
      setSelectedSetlistId(setlist.id);
    }
  };

  const addSongToSetlist = async (song: LibrarySong) => {
    if (!selectedSetlistId) return;
    await perform(
      { action: "add_to_setlist", setlistId: selectedSetlistId, songId: song.id },
      (current) => ({
        ...current,
        setlists: current.setlists.map((list) => list.id === selectedSetlistId && !list.items.some((item) => item.song_id === song.id)
          ? { ...list, items: [...list.items, { id: crypto.randomUUID(), song_id: song.id, sort_order: list.items.length }] }
          : list),
      }),
    );
  };

  const removeSongFromSetlist = async (list: Setlist, songId: string) => {
    await perform(
      { action: "remove_from_setlist", setlistId: list.id, songId },
      (current) => ({
        ...current,
        setlists: current.setlists.map((item) => item.id === list.id
          ? { ...item, items: item.items.filter((setlistItem) => setlistItem.song_id !== songId) }
          : item),
      }),
    );
  };

  const moveSongInSetlist = async (list: Setlist, songId: string, direction: "up" | "down") => {
    await perform(
      { action: "move_setlist_item", setlistId: list.id, songId, direction },
      (current) => ({
        ...current,
        setlists: current.setlists.map((item) => {
          if (item.id !== list.id) return item;
          const songs = [...item.items];
          const index = songs.findIndex((setlistItem) => setlistItem.song_id === songId);
          const target = index + (direction === "up" ? -1 : 1);
          if (index < 0 || target < 0 || target >= songs.length) return item;
          [songs[index], songs[target]] = [songs[target], songs[index]];
          return { ...item, items: songs.map((setlistItem, sort_order) => ({ ...setlistItem, sort_order })) };
        }),
      }),
    );
  };

  const archiveSong = async (song: LibrarySong) => {
    const success = await perform(
      { action: "archive_song", id: song.id },
      (current) => ({ ...current, songs: current.songs.filter((item) => item.id !== song.id) }),
    );
    if (success) setNotice("Song archived. The original course kirtan and learning resources are untouched.");
  };

  const duplicateSong = async (song: LibrarySong) => {
    const now = new Date().toISOString();
    const copy: LibrarySong = { ...song, id: crypto.randomUUID(), title: `${song.title} (copy)`, created_at: now, updated_at: now };
    await perform(
      { action: "duplicate_song", id: song.id },
      (current) => ({ ...current, songs: [copy, ...current.songs] }),
    );
  };

  const deleteSong = async (song: LibrarySong) => {
    if (!window.confirm(`Delete “${song.title}” from your Library? This cannot be undone.`)) return;
    await perform(
      { action: "delete_song", id: song.id },
      (current) => ({ ...current, songs: current.songs.filter((item) => item.id !== song.id), setlists: current.setlists.map((list) => ({ ...list, items: list.items.filter((item) => item.song_id !== song.id) })) }),
    );
  };

  const deleteSetlist = async (setlist: Setlist) => {
    if (!window.confirm(`Delete the “${setlist.title}” setlist? The songs will stay in your Library.`)) return;
    await perform(
      { action: "delete_setlist", id: setlist.id },
      (current) => ({ ...current, setlists: current.setlists.filter((item) => item.id !== setlist.id) }),
    );
  };

  const songById = (id: string) => data?.songs.find((song) => song.id === id);
  const favoriteKirtans = useMemo(
    () => (data?.favorites ?? []).filter((favorite) => favorite.item_type === "kirtan").map((favorite) => data?.kirtans.find((kirtan) => kirtan.id === favorite.item_id)).filter((kirtan): kirtan is KirtanOption => Boolean(kirtan)),
    [data],
  );

  useEffect(() => {
    if (!importOpen && !songFormOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setImportOpen(false);
        clearSongForm();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [importOpen, songFormOpen]);

  return (
    <StudentShell
      studentName={data?.profile?.fullName || "Student"}
      avatarUrl={data?.profile?.avatarUrl}
      mode={data?.mode || "local_preview"}
      pageContext="Personal Library"
    >
      <div className="space-y-8">
        <PortalPageHeading
          eyebrow="Kirtan Guide · Personal Music"
          title="My Library"
          description="Your personal songs, custom arrangements, pinned kirtan favourites, and setlists in one serene, private place."
          actions={
            <>
              <PortalButton
                variant="secondary"
                onClick={() => {
                  setImportPreview(null);
                  setImportOpen(true);
                }}
              >
                <FileText className="h-4 w-4 text-[var(--jp-copper-ink)]" />
                Import song text
              </PortalButton>
              <PortalButton variant="primary" onClick={() => openSong()}>
                <Plus className="h-4 w-4" />
                New song
              </PortalButton>
            </>
          }
        />

        {data?.mode === "local_preview" && (
          <PortalBanner tone="warning">
            Preview library changes are saved in this browser. Sign in to sync your private Library across devices.
          </PortalBanner>
        )}
        {notice && (
          <PortalBanner tone="success" icon={<Check className="h-4 w-4 text-[var(--jp-accent)]" />}>
            {notice}
          </PortalBanner>
        )}
        {error && <PortalBanner tone="danger">{error}</PortalBanner>}

        {loading ? (
          <PortalLoadingSkeleton rows={4} />
        ) : (
          <div className="space-y-8">
            <section className="grid gap-6 xl:grid-cols-2" aria-label="Personal songs and arrangements">
              {/* My Songs */}
              <PortalSurface className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">My songs</h2>
                    <p className="mt-1 text-sm text-[var(--jp-muted)]">Create, edit, search and archive your own music.</p>
                  </div>
                  <Music2 className="h-5 w-5 shrink-0 text-[var(--jp-accent)]" aria-hidden="true" />
                </div>

                <div className="relative mt-4">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--jp-muted)]" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search songs, keys or tags"
                    aria-label="Search your library"
                    className="w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] pl-9 pr-3 text-sm text-[var(--jp-ink)]"
                  />
                </div>

                <div className="mt-4 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                  {filteredSongs
                    .filter((song) => song.song_kind === "personal")
                    .map((song) => (
                      <div key={song.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[var(--jp-ink)]">{song.title}</p>
                          <p className="mt-0.5 text-xs text-[var(--jp-muted)]">
                            <span className="jp-notation">Key {song.musical_key}</span>
                            {song.tags.length ? ` · ${song.tags.join(", ")}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {data?.setlists.length ? (
                            <button
                              type="button"
                              title="Add to selected setlist"
                              disabled={!selectedSetlistId || busy}
                              onClick={() => void addSongToSetlist(song)}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)] disabled:opacity-40"
                            >
                              <ListMusic className="h-4 w-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openSong(song)}
                            aria-label={`Edit ${song.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void duplicateSong(song)}
                            aria-label={`Duplicate ${song.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void archiveSong(song)}
                            aria-label={`Archive ${song.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]"
                          >
                            <Archive className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteSong(song)}
                            aria-label={`Delete ${song.title}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-danger-bg)] hover:text-[var(--jp-danger-text)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}

                  {!filteredSongs.some((song) => song.song_kind === "personal") && (
                    <div className="pt-4">
                      <PortalEmptyState
                        title="No personal songs yet"
                        description="Create a new song or import a chord sheet to build your own devotional repertoire."
                      />
                    </div>
                  )}
                </div>
              </PortalSurface>

              {/* My Arrangements */}
              <PortalSurface className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">My arrangements</h2>
                    <p className="mt-1 text-sm text-[var(--jp-muted)]">
                      Save a personal key or chord variation of any studio kirtan without modifying the original.
                    </p>
                  </div>
                  <BookOpen className="h-5 w-5 shrink-0 text-[var(--jp-accent)]" aria-hidden="true" />
                </div>

                {data?.kirtans.length ? (
                  <form onSubmit={(event) => void saveArrangement(event)} className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <label className="sr-only" htmlFor="arrangement-kirtan">Choose a kirtan</label>
                    <select
                      id="arrangement-kirtan"
                      value={arrangementKirtanId}
                      onChange={(event) => {
                        setArrangementKirtanId(event.target.value);
                        const item = data.kirtans.find((kirtan) => kirtan.id === event.target.value);
                        if (item && !arrangementTitle) setArrangementTitle(`${item.title} · My arrangement`);
                      }}
                      required
                      className="min-w-0 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm text-[var(--jp-ink)]"
                    >
                      <option value="">Select a kirtan</option>
                      {data.kirtans.map((kirtan) => (
                        <option key={kirtan.id} value={kirtan.id}>{kirtan.title}</option>
                      ))}
                    </select>
                    <label className="sr-only" htmlFor="arrangement-title">Arrangement title</label>
                    <input
                      id="arrangement-title"
                      value={arrangementTitle}
                      onChange={(event) => setArrangementTitle(event.target.value)}
                      placeholder="Arrangement title"
                      maxLength={160}
                      className="min-w-0 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm text-[var(--jp-ink)]"
                    />
                    <PortalButton type="submit" variant="secondary" disabled={busy}>
                      <Save className="h-4 w-4 text-[var(--jp-accent)]" />
                      Save
                    </PortalButton>
                  </form>
                ) : (
                  <p className="mt-4 text-sm text-[var(--jp-muted)]">No kirtans are available to this account yet.</p>
                )}

                <div className="mt-4 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                  {filteredSongs
                    .filter((song) => song.song_kind === "arrangement")
                    .map((song) => {
                      const source = data?.kirtans.find((kirtan) => kirtan.id === song.source_kirtan_id);
                      return (
                        <div key={song.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-[var(--jp-ink)]">{song.title}</p>
                            <p className="mt-0.5 text-xs text-[var(--jp-muted)]">
                              {source?.title || "Personal arrangement"} ·{" "}
                              <span className="jp-notation">Key {song.musical_key}</span>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openSong(song)}
                              aria-label={`Edit ${song.title}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <Link
                              href={`/student/kirtan-guide?song=${encodeURIComponent(song.source_kirtan_id || "")}`}
                              className="text-xs font-semibold text-[var(--jp-accent)] hover:underline"
                            >
                              Open Kirtan Guide →
                            </Link>
                          </div>
                        </div>
                      );
                    })}

                  {!filteredSongs.some((song) => song.song_kind === "arrangement") && (
                    <div className="pt-4">
                      <PortalEmptyState
                        title="No personal arrangements yet"
                        description="Choose any course kirtan above to save a personal key or chord cue version."
                      />
                    </div>
                  )}
                </div>
              </PortalSurface>
            </section>

            {/* Favourites & Setlists */}
            <section className="grid gap-6 xl:grid-cols-2" aria-label="Favourites and practice setlists">
              <PortalSurface className="p-6">
                <div className="flex items-start justify-between gap-3 border-b border-[var(--jp-border)] pb-4">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Pinned favourites</h2>
                    <p className="mt-1 text-sm text-[var(--jp-muted)]">Kirtans you have starred inside the Kirtan Guide.</p>
                  </div>
                  <Heart className="h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" aria-hidden="true" />
                </div>

                <div className="mt-3 divide-y divide-[var(--jp-border)]">
                  {favoriteKirtans.map((kirtan) => (
                    <Link
                      key={kirtan.id}
                      href={`/student/kirtan-guide?song=${encodeURIComponent(kirtan.id)}`}
                      className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-[var(--jp-accent)]"
                    >
                      <span className="font-medium text-[var(--jp-ink)]">{kirtan.title}</span>
                      <span className="jp-notation text-xs text-[var(--jp-muted)]">{kirtan.learning_key}</span>
                    </Link>
                  ))}
                  {!favoriteKirtans.length && (
                    <div className="pt-3">
                      <PortalEmptyState
                        title="No favourite kirtans yet"
                        description="Star any chant in Kirtan Guide to keep it right here."
                        action={
                          <PortalLinkButton href="/student/kirtan-guide" variant="secondary" size="sm">
                            Explore Kirtans
                          </PortalLinkButton>
                        }
                      />
                    </div>
                  )}
                </div>
              </PortalSurface>

              <PortalSurface className="p-6">
                <div className="flex items-start justify-between gap-3 border-b border-[var(--jp-border)] pb-4">
                  <div>
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Setlists</h2>
                    <p className="mt-1 text-sm text-[var(--jp-muted)]">Group songs in sequence for morning sadhana or group kirtan.</p>
                  </div>
                  <ListMusic className="h-5 w-5 shrink-0 text-[var(--jp-accent)]" aria-hidden="true" />
                </div>

                <form onSubmit={(event) => void createSetlist(event)} className="mt-4 flex gap-2">
                  <label htmlFor="setlist-title" className="sr-only">New setlist name</label>
                  <input
                    id="setlist-title"
                    value={newSetlistTitle}
                    onChange={(event) => setNewSetlistTitle(event.target.value)}
                    placeholder="New setlist name"
                    maxLength={120}
                    className="min-w-0 flex-1 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm text-[var(--jp-ink)]"
                  />
                  <PortalButton type="submit" variant="primary" disabled={busy || !newSetlistTitle.trim()}>
                    <Plus className="h-4 w-4" /> Create
                  </PortalButton>
                </form>

                {data?.setlists.length ? (
                  <div className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="selected-setlist" className="block text-xs font-semibold text-[var(--jp-ink)]">
                        Active setlist for adding songs
                      </label>
                      <select
                        id="selected-setlist"
                        value={selectedSetlistId}
                        onChange={(event) => setSelectedSetlistId(event.target.value)}
                        className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm text-[var(--jp-ink)]"
                      >
                        <option value="">Select a setlist</option>
                        {data.setlists.map((list) => (
                          <option key={list.id} value={list.id}>{list.title}</option>
                        ))}
                      </select>
                    </div>

                    <div className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
                      {data.setlists.map((list) => (
                        <div key={list.id} className="py-3.5">
                          <div className="flex items-center justify-between">
                            <strong className="font-serif text-lg text-[var(--jp-ink)]">{list.title}</strong>
                            <button
                              type="button"
                              onClick={() => void deleteSetlist(list)}
                              aria-label={`Delete ${list.title}`}
                              className="rounded-md p-1.5 text-[var(--jp-muted)] hover:bg-[var(--jp-danger-bg)] hover:text-[var(--jp-danger-text)]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          {list.items.length ? (
                            <ol className="mt-2 space-y-1.5 text-sm text-[var(--jp-muted)]">
                              {list.items.map((item, index) => (
                                <li key={item.id} className="flex items-center justify-between gap-2">
                                  <span className="truncate">
                                    <span className="jp-notation mr-1.5 text-xs">{index + 1}.</span>
                                    {songById(item.song_id)?.title || "Saved song"}
                                  </span>
                                  <div className="flex shrink-0 items-center gap-0.5">
                                    <button
                                      type="button"
                                      disabled={busy || index === 0}
                                      onClick={() => void moveSongInSetlist(list, item.song_id, "up")}
                                      aria-label={`Move ${songById(item.song_id)?.title || "song"} up`}
                                      className="p-1.5 text-[var(--jp-muted)] hover:text-[var(--jp-accent)] disabled:opacity-30"
                                    >
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy || index === list.items.length - 1}
                                      onClick={() => void moveSongInSetlist(list, item.song_id, "down")}
                                      aria-label={`Move ${songById(item.song_id)?.title || "song"} down`}
                                      className="p-1.5 text-[var(--jp-muted)] hover:text-[var(--jp-accent)] disabled:opacity-30"
                                    >
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void removeSongFromSetlist(list, item.song_id)}
                                      aria-label={`Remove ${songById(item.song_id)?.title || "song"} from ${list.title}`}
                                      className="p-1.5 text-[var(--jp-muted)] hover:text-[var(--jp-danger-text)] disabled:opacity-50"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ol>
                          ) : (
                            <p className="mt-1 text-xs text-[var(--jp-muted)]">
                              Select this setlist above and click the list icon on any personal song to add it.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[var(--jp-muted)]">
                    Create your first setlist above to sequence songs for practice.
                  </p>
                )}
              </PortalSurface>
            </section>
          </div>
        )}

        {importOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setImportOpen(false);
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="import-title"
              className="jp-surface max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[var(--jp-border)] pb-4">
                <div>
                  <p className="jp-page-eyebrow">Bring Your Own Song</p>
                  <h2 id="import-title" className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">
                    Import lyrics and chord cues
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--jp-muted)]">
                    Paste text with chord symbols in brackets, such as [C] or [G7]. Review the parsed draft before saving.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  aria-label="Close import"
                  className="rounded-md p-2 text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-5 space-y-4">
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Song title
                  <input
                    value={importTitle}
                    onChange={(event) => setImportTitle(event.target.value)}
                    maxLength={160}
                    className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                    placeholder="Name your song"
                  />
                </label>
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Paste lyrics or chord sheet
                  <textarea
                    value={importSource}
                    onChange={(event) => {
                      setImportSource(event.target.value);
                      setImportPreview(null);
                    }}
                    rows={8}
                    maxLength={30000}
                    placeholder="[C]Om Gan Ganapataye&#10;[G]Namo Namah"
                    className="jp-notation mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] p-3 text-sm leading-relaxed"
                  />
                </label>
                <PortalButton
                  variant="secondary"
                  onClick={() => setImportPreview(parseChordSheet(importSource))}
                  disabled={!importSource.trim()}
                >
                  Prepare review draft
                </PortalButton>
                {importPreview && (
                  <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface-soft)]/60 p-4">
                    <p className="text-sm font-semibold text-[var(--jp-ink)]">Draft ready for review</p>
                    <p className="mt-1 text-xs text-[var(--jp-muted)]">
                      Found {importPreview.cues.length} chord cue{importPreview.cues.length === 1 ? "" : "s"}.
                      Suggested key: <strong className="jp-notation">{importPreview.suggestedKey}</strong>.
                    </p>
                    <pre className="mt-3 max-h-36 overflow-auto whitespace-pre-wrap text-xs text-[var(--jp-ink)]">
                      {importPreview.lyrics}
                    </pre>
                  </div>
                )}
                <label className="flex items-start gap-3 border-t border-[var(--jp-border)] pt-4 text-sm text-[var(--jp-ink)]">
                  <input
                    type="checkbox"
                    checked={importRightsConfirmed}
                    onChange={(event) => setImportRightsConfirmed(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--jp-accent)]"
                  />
                  <span>I own this material or have permission to save a private copy in my Library.</span>
                </label>
                <div className="flex justify-end gap-2.5 pt-2">
                  <PortalButton variant="secondary" onClick={() => setImportOpen(false)}>
                    Cancel
                  </PortalButton>
                  <PortalButton
                    variant="primary"
                    disabled={!importPreview || !importTitle.trim() || !importRightsConfirmed}
                    onClick={() => {
                      if (!importPreview) return;
                      setEditingId(null);
                      setSongTitle(importTitle.trim());
                      setSongKey(importPreview.suggestedKey);
                      setLyrics(importPreview.lyrics);
                      setMelodyNotes("");
                      setChordCueText(importPreview.cues.map((cue) => `${cue.line + 1}:${cue.chord}`).join(", "));
                      setTagsText("Imported");
                      setNotes("Imported text draft — review and correct before practice.");
                      setSourceUrl("");
                      setImportOpen(false);
                      setSongFormOpen(true);
                    }}
                  >
                    Review in editor
                  </PortalButton>
                </div>
              </div>
            </section>
          </div>
        )}

        {songFormOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            role="presentation"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) clearSongForm();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="song-form-title"
              className="jp-surface max-h-[92vh] w-full max-w-2xl overflow-y-auto p-6 shadow-2xl sm:p-8"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[var(--jp-border)] pb-4">
                <div>
                  <p className="jp-page-eyebrow">Personal Song Editor</p>
                  <h2 id="song-form-title" className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">
                    {editingId ? "Edit your song" : "Create a song"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={clearSongForm}
                  aria-label="Close editor"
                  className="rounded-md p-2 text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <form onSubmit={(event) => void submitSong(event)} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                  <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                    Song title
                    <input
                      required
                      maxLength={160}
                      value={songTitle}
                      onChange={(event) => setSongTitle(event.target.value)}
                      className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                    Key
                    <input
                      maxLength={40}
                      value={songKey}
                      onChange={(event) => setSongKey(event.target.value)}
                      className="jp-notation mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                    />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Lyrics
                  <textarea
                    maxLength={30000}
                    rows={7}
                    value={lyrics}
                    onChange={(event) => setLyrics(event.target.value)}
                    placeholder="Paste or write your own lyrics. Keep each verse on a separate line."
                    className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] p-3 text-sm leading-relaxed"
                  />
                </label>
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Melody notes <span className="font-normal text-[var(--jp-muted)]">(optional)</span>
                  <textarea
                    maxLength={20000}
                    rows={3}
                    value={melodyNotes}
                    onChange={(event) => setMelodyNotes(event.target.value)}
                    placeholder="S R G M… or your own cue notation"
                    className="jp-notation mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] p-3 text-sm"
                  />
                </label>
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Chord cues by line <span className="font-normal text-[var(--jp-muted)]">(example: 1:C, 2:G, 3:F)</span>
                  <input
                    value={chordCueText}
                    onChange={(event) => setChordCueText(event.target.value)}
                    placeholder="1:C, 2:G"
                    className="jp-notation mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                  />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                    Tags <span className="font-normal text-[var(--jp-muted)]">(comma separated)</span>
                    <input
                      value={tagsText}
                      onChange={(event) => setTagsText(event.target.value)}
                      maxLength={400}
                      placeholder="Kirtan, morning practice"
                      className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                    />
                  </label>
                  <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                    Source link <span className="font-normal text-[var(--jp-muted)]">(optional)</span>
                    <input
                      type="url"
                      value={sourceUrl}
                      onChange={(event) => setSourceUrl(event.target.value)}
                      maxLength={1000}
                      placeholder="https://"
                      className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
                    />
                  </label>
                </div>
                <label className="block text-sm font-semibold text-[var(--jp-ink)]">
                  Private notes
                  <textarea
                    maxLength={5000}
                    rows={2}
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] p-3 text-sm"
                  />
                </label>
                <div className="flex justify-end gap-2.5 border-t border-[var(--jp-border)] pt-4">
                  <PortalButton variant="secondary" onClick={clearSongForm}>
                    Cancel
                  </PortalButton>
                  <PortalButton type="submit" variant="primary" disabled={busy}>
                    <Save className="h-4 w-4" /> Save song
                  </PortalButton>
                </div>
              </form>
            </section>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
