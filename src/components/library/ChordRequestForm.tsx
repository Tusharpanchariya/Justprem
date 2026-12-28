"use client";

import { useState } from "react";
import { FIELD, LABEL, TEXT_FIELD } from "@/components/student/PortalDialog";
import { PortalButton } from "@/components/student/PortalUI";
import { CHROMATIC_SCALES } from "@/lib/music/scale-reference";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { displayChord } from "@/lib/student/musicTheory";

export type ChordWish = { title: string; songs: { name: string; link: string }[]; isPlaylist: boolean };
export const EMPTY_WISH: ChordWish = { title: "", songs: [{ name: "", link: "" }], isPlaylist: false };

/** Asks the team for the chords of one song or a whole playlist. Name and email come from the account. */
export function ChordRequestForm({ wish, onSent }: { wish: ChordWish; onSent: () => void }) {
  const [name, setName] = useState(wish.title);
  const [link, setLink] = useState(wish.songs[0]?.link ?? "");
  const [musicalKey, setMusicalKey] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"open" | "sending" | "sent">("open");
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState("sending");
    setError("");
    const songs = wish.isPlaylist ? wish.songs : [{ name: name.trim(), link: link.trim() }];
    const response = await studentApiFetch("/api/student/chord-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: name.trim(), songs, isPlaylist: wish.isPlaylist, musicalKey, note }),
    }).catch(() => null);
    if (response?.ok) {
      setState("sent");
      onSent();
      return;
    }
    const answer = (await response?.json().catch(() => null)) as { error?: string } | null;
    setError(answer?.error ?? "Your request was not sent. Please try again.");
    setState("open");
  };

  if (state === "sent") return <p role="status" className="text-lg leading-8">Thank you. We have your request, and we will send the chords to your email.</p>;

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      {wish.isPlaylist ? (
        <div>
          <p className="font-semibold">{wish.title}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {wish.songs.map((song, index) => <li key={index}>{song.name}</li>)}
          </ol>
        </div>
      ) : (
        <>
          <label className={LABEL}>
            Song name
            <input required value={name} onChange={(event) => setName(event.target.value)} maxLength={200} className={FIELD} />
          </label>
          <label className={LABEL}>
            YouTube or Spotify link
            <input type="url" value={link} onChange={(event) => setLink(event.target.value)} maxLength={1000} placeholder="https://" className={FIELD} />
          </label>
        </>
      )}
      <label className={LABEL}>
        Key you like to sing in <span className="font-normal text-[var(--jp-muted)]">optional</span>
        <select value={musicalKey} onChange={(event) => setMusicalKey(event.target.value)} className={FIELD}>
          <option value="">Any key</option>
          {CHROMATIC_SCALES.map((note) => <option key={note} value={displayChord(note)}>{displayChord(note)}</option>)}
        </select>
      </label>
      <label className={LABEL}>
        Anything we should know? <span className="font-normal text-[var(--jp-muted)]">optional</span>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={2000} className={TEXT_FIELD} />
      </label>
      {error && <p role="alert" className="text-sm text-[var(--jp-danger-text)]">{error}</p>}
      <PortalButton type="submit" variant="primary" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send to the team"}</PortalButton>
    </form>
  );
}
