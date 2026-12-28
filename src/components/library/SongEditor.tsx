"use client";

import { useMemo, useState } from "react";
import { Move, Save } from "lucide-react";
import { KirtanLine } from "@/components/student/KirtanLine";
import { FIELD, LABEL, TEXT_FIELD } from "@/components/student/PortalDialog";
import { PortalButton } from "@/components/student/PortalUI";
import type { LibrarySong } from "@/lib/student/libraryTypes";
import { displayChord, extractKeyRootAndQuality, getChordFamilyForKey } from "@/lib/student/musicTheory";
import { moveCuesWithText, placeCues, readChord, songLines } from "@/lib/student/songText";

export type SongDraft = Pick<LibrarySong, "title" | "musical_key" | "lyrics" | "melody_notes" | "chord_cues" | "tags" | "notes" | "source_url">;
export const EMPTY_SONG: SongDraft = { title: "", musical_key: "C", lyrics: "", melody_notes: "", chord_cues: [], tags: [], notes: "", source_url: null };

/** Writes a song. The chords are put above the words by tapping, and moved by sliding, as in the Kirtan Guide. */
export function SongEditor({ song, busy, onSave, onCancel }: { song: SongDraft; busy: boolean; onSave: (song: SongDraft) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(song);
  const [tags, setTags] = useState(song.tags.join(", "));
  const [chord, setChord] = useState(song.chord_cues[0]?.chord ?? "C");
  const [other, setOther] = useState("");
  const [moving, setMoving] = useState(false);
  // Moved chords are written into the song when the moving is over, so a chord never jumps under the finger.
  const [moved, setMoved] = useState<Record<string, number>>({});
  const { lyrics, chord_cues: cues } = draft;
  const lines = useMemo(() => songLines(lyrics, cues), [lyrics, cues]);
  const family = useMemo(() => {
    const { root, quality } = extractKeyRootAndQuality(draft.musical_key || "C");
    return [...new Set(getChordFamilyForKey(root, quality).map(({ symbol }) => symbol))];
  }, [draft.musical_key]);
  const palette = family.includes(chord) ? family : [chord, ...family];

  const change = (part: Partial<SongDraft>) => setDraft((now) => ({ ...now, ...part }));
  const placed = () => placeCues(lines, lyrics, cues, moved);

  const stopMoving = () => {
    change({ chord_cues: placed() });
    setMoved({});
    setMoving(false);
  };

  const wordAt = (key: string) => {
    const [line, index] = key.split(":").map(Number);
    return { line, word: lines[line].words[index] };
  };

  const putChord = (key: string) => {
    const { line, word } = wordAt(key);
    change({ chord_cues: word.cue === null ? [...cues, { line, chord, at: word.start }] : cues.map((cue, index) => (index === word.cue ? { ...cue, chord } : cue)) });
  };

  const removeChord = (key: string) => {
    const { word } = wordAt(key);
    change({ chord_cues: cues.filter((_, index) => index !== word.cue) });
  };

  const useOther = () => {
    const read = readChord(other);
    if (!read) return;
    setChord(read);
    setOther("");
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ ...draft, title: draft.title.trim(), chord_cues: placed(), tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean).slice(0, 12), source_url: draft.source_url?.trim() || null });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <label className={LABEL}>
          Song title
          <input required maxLength={160} value={draft.title} onChange={(event) => change({ title: event.target.value })} className={FIELD} />
        </label>
        <label className={LABEL}>
          Key
          <input required maxLength={40} value={draft.musical_key} onChange={(event) => change({ musical_key: event.target.value })} className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        Words
        <textarea
          maxLength={30000}
          rows={6}
          value={lyrics}
          onChange={(event) => {
            change({ lyrics: event.target.value, chord_cues: moveCuesWithText(lyrics, event.target.value, placed()) });
            setMoved({});
          }}
          placeholder="Write or paste the words. Keep each line of the song on its own line."
          className={TEXT_FIELD}
        />
      </label>

      {lyrics.trim() && (
        <section aria-label="Chords above the words" className="border border-[var(--jp-border)] p-4 sm:p-5">
          <p className="text-sm text-[var(--jp-muted)]">
            {moving ? "Slide a chord left or right." : "Choose a chord, then tap the word it belongs to. Tap a chord to take it away."}
          </p>
          <div role="group" aria-label="Chord" className="mt-3 flex flex-wrap items-center gap-2">
            {palette.map((symbol) => (
              <button
                key={symbol}
                type="button"
                disabled={moving}
                aria-pressed={chord === symbol}
                onClick={() => setChord(symbol)}
                className={`jp-notation min-h-11 min-w-11 cursor-pointer rounded-md border px-2.5 text-sm font-semibold disabled:opacity-40 ${
                  chord === symbol ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]" : "border-[var(--jp-border)] bg-[var(--jp-surface)]"
                }`}
              >
                {displayChord(symbol)}
              </button>
            ))}
            <input
              value={other}
              disabled={moving}
              onChange={(event) => setOther(event.target.value)}
              onBlur={useOther}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                useOther();
              }}
              aria-label="Another chord"
              placeholder="Another, like G7"
              maxLength={12}
              className="min-h-11 w-36 border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-sm"
            />
            <PortalButton size="sm" variant={moving ? "primary" : "secondary"} aria-pressed={moving} disabled={!cues.length} onClick={() => (moving ? stopMoving() : setMoving(true))}>
              <Move aria-hidden="true" className="h-4 w-4" /> {moving ? "Done" : "Move chords"}
            </PortalButton>
          </div>
          <div className="mt-4 space-y-2">
            {lines.map(({ line, positions }) =>
              line.segments.length ? (
                <KirtanLine
                  key={line.line_order}
                  line={line}
                  semitones={0}
                  activeChord={chord}
                  moving={moving}
                  positions={{ ...positions, ...moved }}
                  onChord={(_, key) => !moving && removeChord(key)}
                  onMove={(key, offset) => setMoved((now) => ({ ...now, [key]: offset }))}
                  onWord={moving ? undefined : putChord}
                  chordLabel="Take away"
                />
              ) : (
                <div key={line.line_order} className="h-3" />
              ),
            )}
          </div>
        </section>
      )}

      <label className={LABEL}>
        Melody notes <span className="font-normal text-[var(--jp-muted)]">optional</span>
        <textarea maxLength={20000} rows={2} value={draft.melody_notes} onChange={(event) => change({ melody_notes: event.target.value })} placeholder="Sa Re Ga Ma" className={`${TEXT_FIELD} jp-notation`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Tags <span className="font-normal text-[var(--jp-muted)]">optional, with commas</span>
          <input value={tags} onChange={(event) => setTags(event.target.value)} maxLength={400} placeholder="Morning, group kirtan" className={FIELD} />
        </label>
        <label className={LABEL}>
          Link <span className="font-normal text-[var(--jp-muted)]">optional</span>
          <input type="url" value={draft.source_url ?? ""} onChange={(event) => change({ source_url: event.target.value })} maxLength={1000} placeholder="https://" className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        Private notes <span className="font-normal text-[var(--jp-muted)]">optional</span>
        <textarea maxLength={5000} rows={2} value={draft.notes} onChange={(event) => change({ notes: event.target.value })} className={TEXT_FIELD} />
      </label>
      <div className="flex justify-end gap-2.5 border-t border-[var(--jp-border)] pt-4">
        <PortalButton variant="secondary" onClick={onCancel}>Cancel</PortalButton>
        <PortalButton type="submit" variant="primary" disabled={busy}>
          <Save aria-hidden="true" className="h-4 w-4" /> Save song
        </PortalButton>
      </div>
    </form>
  );
}
