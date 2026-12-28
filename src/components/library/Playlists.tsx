"use client";

import { useState } from "react";
import { ExternalLink, ListMusic, MessageCircleQuestion, Music2, Plus, Trash2, X } from "lucide-react";
import type { ChordWish } from "@/components/library/ChordRequestForm";
import { PortalButton, PortalSurface } from "@/components/student/PortalUI";
import { SortableList } from "@/components/student/SortableList";
import type { LibraryData, Playlist, PlaylistItem, SaveLibrary } from "@/lib/student/libraryTypes";
import { readMusicLink } from "@/lib/student/musicLink";

const ICON_BUTTON = "inline-flex h-11 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)] hover:text-[var(--jp-ink)]";
const INPUT = "min-h-11 min-w-0 flex-1 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-base text-[var(--jp-ink)]";

/** Songs from the library and links from YouTube and Spotify, in the student's own order. */
export function Playlists({ data, busy, save, onOpenSong, onAsk }: { data: LibraryData; busy: boolean; save: SaveLibrary; onOpenSong: (id: string) => void; onAsk: (wish: ChordWish) => void }) {
  const [title, setTitle] = useState("");

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = title.trim();
    const saved = await save({ action: "create_setlist", title: name }, (now) => ({ ...now, setlists: [{ id: crypto.randomUUID(), title: name, items: [] }, ...now.setlists] }));
    if (saved) setTitle("");
  };

  return (
    <PortalSurface as="section" aria-label="Playlists" className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Playlists</h2>
          <p className="mt-1 text-sm text-[var(--jp-muted)]">Your songs, and links from YouTube and Spotify, together.</p>
        </div>
        <ListMusic aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
      </div>
      <form onSubmit={(event) => void create(event)} className="mt-4 flex gap-2">
        <input value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Name of the new playlist" placeholder="New playlist" maxLength={120} className={INPUT} />
        <PortalButton type="submit" variant="primary" disabled={busy || !title.trim()}>
          <Plus aria-hidden="true" className="h-4 w-4" /> Create
        </PortalButton>
      </form>
      <div className="mt-5 divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
        {data.setlists.map((list) => <OnePlaylist key={list.id} list={list} data={data} busy={busy} save={save} onOpenSong={onOpenSong} onAsk={onAsk} />)}
      </div>
    </PortalSurface>
  );
}

function OnePlaylist({ list, data, busy, save, onOpenSong, onAsk }: { list: Playlist; data: LibraryData; busy: boolean; save: SaveLibrary; onOpenSong: (id: string) => void; onAsk: (wish: ChordWish) => void }) {
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const songOf = (item: PlaylistItem) => data.songs.find((song) => song.id === item.song_id);
  // An archived song leaves the library, and its place in the playlist is not shown.
  const items = list.items.filter((item) => item.link_url || songOf(item));
  const nameOf = (item: PlaylistItem) => item.link_title ?? songOf(item)?.title ?? "Song";
  const wishFor = (item: PlaylistItem) => ({ name: nameOf(item), link: item.link_url ?? readMusicLink(songOf(item)?.source_url ?? "") ?? "" });
  const free = data.songs.filter((song) => !list.items.some((item) => item.song_id === song.id));

  const change = (part: (items: PlaylistItem[]) => PlaylistItem[]) => (now: LibraryData) => ({
    ...now,
    setlists: now.setlists.map((other) => (other.id === list.id ? { ...other, items: part(other.items) } : other)),
  });
  const added = (part: Partial<PlaylistItem>): PlaylistItem => ({ id: crypto.randomUUID(), song_id: null, link_url: null, link_title: null, link_image: null, sort_order: list.items.length, ...part });

  const addLink = async (event: React.FormEvent) => {
    event.preventDefault();
    const url = readMusicLink(link);
    if (!url) return setLinkError("Please paste a link from YouTube or Spotify.");
    setLinkError("");
    if (await save({ action: "add_link", setlistId: list.id, url }, change((now) => [...now, added({ link_url: url, link_title: url.includes("spotify") ? "Spotify link" : "YouTube link" })]))) setLink("");
  };

  return (
    <div className="py-4">
      <div className="flex items-center gap-1">
        <h3 className="min-w-0 flex-1 truncate font-serif text-xl text-[var(--jp-ink)]">{list.title}</h3>
        {items.length > 0 && (
          <button type="button" className={`${ICON_BUTTON} !w-auto gap-2 px-2 text-sm`} onClick={() => onAsk({ title: list.title, songs: items.map(wishFor), isPlaylist: true })}>
            <MessageCircleQuestion aria-hidden="true" className="h-4 w-4" /> Ask for all chords
          </button>
        )}
        <button
          type="button"
          aria-label={`Delete ${list.title}`}
          className={ICON_BUTTON}
          onClick={() => {
            if (window.confirm(`Delete the playlist “${list.title}”? Your songs stay in your Library.`)) void save({ action: "delete_setlist", id: list.id }, (now) => ({ ...now, setlists: now.setlists.filter((other) => other.id !== list.id) }));
          }}
        >
          <Trash2 aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>

      {items.length > 0 && (
        <div className="mt-2">
          <SortableList
            items={items}
            nameOf={nameOf}
            onOrder={(order) => void save({ action: "order_setlist", setlistId: list.id, itemIds: order.map((item) => item.id) }, change(() => order), "The new order is saved.")}
          >
            {(item) => (
              <div className="flex items-center gap-2 py-1.5">
                {item.link_image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.link_image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-10 w-16 shrink-0 object-cover" />
                ) : (
                  <span aria-hidden="true" className="flex h-10 w-16 shrink-0 items-center justify-center bg-[var(--jp-surface-soft)] text-[var(--jp-muted)]"><Music2 className="h-4 w-4" /></span>
                )}
                {item.link_url ? (
                  <a href={item.link_url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm text-[var(--jp-ink)] hover:underline">
                    <span className="line-clamp-2">{nameOf(item)}</span>
                    <ExternalLink aria-label="Opens YouTube or Spotify" className="h-3.5 w-3.5 shrink-0 text-[var(--jp-muted)]" />
                  </a>
                ) : (
                  <button type="button" onClick={() => item.song_id && onOpenSong(item.song_id)} className="min-h-11 min-w-0 flex-1 cursor-pointer text-left text-sm text-[var(--jp-ink)] hover:underline">
                    <span className="line-clamp-2">{nameOf(item)}</span>
                  </button>
                )}
                <button type="button" aria-label={`Ask for the chords of ${nameOf(item)}`} title="Ask for chords" className={ICON_BUTTON} onClick={() => onAsk({ title: nameOf(item), songs: [wishFor(item)], isPlaylist: false })}>
                  <MessageCircleQuestion aria-hidden="true" className="h-4 w-4" />
                </button>
                <button type="button" aria-label={`Take ${nameOf(item)} out of the playlist`} disabled={busy} className={ICON_BUTTON} onClick={() => void save({ action: "remove_from_setlist", setlistId: list.id, itemId: item.id }, change((now) => now.filter((other) => other.id !== item.id)))}>
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            )}
          </SortableList>
        </div>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <form onSubmit={(event) => void addLink(event)} className="flex gap-2">
          <input type="url" value={link} onChange={(event) => setLink(event.target.value)} aria-label={`YouTube or Spotify link for ${list.title}`} placeholder="YouTube or Spotify link" className={INPUT} />
          <PortalButton type="submit" variant="secondary" disabled={busy || !link.trim()}>Add</PortalButton>
        </form>
        {free.length > 0 && (
          <select
            value=""
            disabled={busy}
            aria-label={`Add one of your songs to ${list.title}`}
            onChange={(event) => {
              const songId = event.target.value;
              void save({ action: "add_to_setlist", setlistId: list.id, songId }, change((now) => [...now, added({ song_id: songId })]));
            }}
            className={INPUT}
          >
            <option value="">Add one of your songs</option>
            {free.map((song) => <option key={song.id} value={song.id}>{song.title}</option>)}
          </select>
        )}
      </div>
      {linkError && <p role="alert" className="mt-2 text-sm text-[var(--jp-danger-text)]">{linkError}</p>}
    </div>
  );
}
