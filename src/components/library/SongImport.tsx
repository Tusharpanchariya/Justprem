"use client";

import { useState } from "react";
import { FIELD, LABEL, TEXT_FIELD } from "@/components/student/PortalDialog";
import { PortalButton } from "@/components/student/PortalUI";
import { parseChordSheet } from "@/lib/student/songText";
import { EMPTY_SONG, type SongDraft } from "@/components/library/SongEditor";

/** Turns a pasted chord sheet into a song. It opens in the editor before anything is saved. */
export function SongImport({ onReady }: { onReady: (song: SongDraft) => void }) {
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("");
  const [allowed, setAllowed] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const { lyrics, cues, suggestedKey } = parseChordSheet(source);
        onReady({ ...EMPTY_SONG, title: title.trim(), lyrics, chord_cues: cues, musical_key: suggestedKey, tags: ["Imported"] });
      }}
    >
      <label className={LABEL}>
        Song title
        <input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={160} className={FIELD} />
      </label>
      <label className={LABEL}>
        Words with chords
        <span className="mt-1 block font-normal text-[var(--jp-muted)]">Put the chords in square brackets, like [C] or [G7], just before the word.</span>
        <textarea required value={source} onChange={(event) => setSource(event.target.value)} rows={9} maxLength={30000} placeholder={"[C]Om Gan [G]Ganpataye\n[F]Namo [C]Namah"} className={`${TEXT_FIELD} jp-notation`} />
      </label>
      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input type="checkbox" required checked={allowed} onChange={(event) => setAllowed(event.target.checked)} className="mt-0.5 h-5 w-5 accent-[var(--jp-accent)]" />
        <span>I own this material or have permission to save a private copy in my Library.</span>
      </label>
      <div className="flex justify-end border-t border-[var(--jp-border)] pt-4">
        <PortalButton type="submit" variant="primary" disabled={!title.trim() || !source.trim() || !allowed}>Look at it in the editor</PortalButton>
      </div>
    </form>
  );
}
