import type { ChordCue } from "@/lib/student/songText";

export type LibrarySong = {
  id: string;
  title: string;
  song_kind: "personal" | "arrangement";
  source_kirtan_id: string | null;
  musical_key: string;
  lyrics: string;
  melody_notes: string;
  chord_cues: ChordCue[];
  tags: string[];
  notes: string;
  source_url: string | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
};

export type PlaylistItem = {
  id: string;
  /** A song from the library, or a link to YouTube or Spotify. */
  song_id: string | null;
  link_url: string | null;
  link_title: string | null;
  link_image: string | null;
  sort_order: number;
};

export type Playlist = { id: string; title: string; items: PlaylistItem[] };

export type ChordRequest = {
  id: string;
  title: string;
  is_playlist: boolean;
  status: "new" | "working" | "sent";
  pdf_name: string | null;
  created_at: string;
};

export type KirtanOption = { id: string; number: string; title: string; slug: string; learning_key: string };

export type LibraryData = {
  mode: "local_preview" | "authenticated";
  profile?: { fullName?: string; avatarUrl?: string | null };
  songs: LibrarySong[];
  setlists: Playlist[];
  requests: ChordRequest[];
  favorites: Array<{ item_type: string; item_id: string }>;
  kirtans: KirtanOption[];
};

/** Writes one change to the library. The second part shows it at once in the local preview. */
export type SaveLibrary = (body: Record<string, unknown>, preview: (now: LibraryData) => LibraryData, said?: string) => Promise<boolean>;
