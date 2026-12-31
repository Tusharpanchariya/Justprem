"use client";

import { useMemo, useState } from "react";
import { ChordKeyboard } from "@/components/student/ChordKeyboard";
import { KirtanLine } from "@/components/student/KirtanLine";
import { PortalButton } from "@/components/student/PortalUI";
import { CHROMATIC_SCALES } from "@/lib/music/scale-reference";
import type { LibrarySong } from "@/lib/student/libraryTypes";
import { displayChord, extractKeyRootAndQuality, noteToSemitone, transposeChordSymbol } from "@/lib/student/musicTheory";
import { songLines, transposeCues, type ChordCue } from "@/lib/student/songText";

/** A student's own song: the words with playable chords above them, in any key. */
export function SongSheet({ song, busy, onKeep, onEdit }: { song: LibrarySong; busy: boolean; onKeep: (key: string, cues: ChordCue[]) => void; onEdit: () => void }) {
  const { root: writtenKey, quality } = extractKeyRootAndQuality(song.musical_key);
  const minor = quality === "Minor" ? "m" : "";
  const writtenRoot = noteToSemitone(writtenKey);
  const [root, setRoot] = useState(writtenRoot);
  const [chosen, setChosen] = useState(song.chord_cues[0]?.chord ?? `${writtenKey}${minor}`);
  const [plays, setPlays] = useState(0);
  const semitones = (root - writtenRoot + 12) % 12;
  const lines = useMemo(() => songLines(song.lyrics, song.chord_cues), [song]);
  const activeChord = transposeChordSymbol(chosen, semitones);
  const newKey = `${CHROMATIC_SCALES[root]}${minor}`;

  return (
    <div className="space-y-5">
      <div role="group" aria-label="Key" className="grid grid-cols-6 gap-2 sm:grid-cols-12">
        {CHROMATIC_SCALES.map((note, semitone) => (
          <button
            key={note}
            type="button"
            aria-pressed={root === semitone}
            onClick={() => setRoot(semitone)}
            className={`min-h-11 cursor-pointer rounded-md border text-sm font-semibold ${
              root === semitone ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]" : "border-[var(--jp-border)] bg-[var(--jp-surface)] hover:border-[var(--jp-accent)]"
            }`}
          >
            {displayChord(note)}
          </button>
        ))}
      </div>

      {song.lyrics.trim() ? (
        <div className="space-y-3">
          {lines.map(({ line, positions }) =>
            line.segments.length ? (
              <KirtanLine
                key={line.line_order}
                line={line}
                semitones={semitones}
                activeChord={activeChord}
                moving={false}
                positions={positions}
                onChord={(chord) => {
                  setChosen(transposeChordSymbol(chord, -semitones));
                  setPlays((count) => count + 1);
                }}
                onMove={() => {}}
              />
            ) : (
              <div key={line.line_order} className="h-3" />
            ),
          )}
        </div>
      ) : (
        <p className="text-[var(--jp-muted)]">There are no words yet.</p>
      )}

      {song.chord_cues.length > 0 && <ChordKeyboard root={root} chord={activeChord} plays={plays} minor={quality === "Minor"} />}
      {song.melody_notes && <p className="jp-notation whitespace-pre-line border-t border-[var(--jp-border)] pt-4 text-sm">{song.melody_notes}</p>}
      {song.notes && <p className="whitespace-pre-line border-t border-[var(--jp-border)] pt-4 text-sm text-[var(--jp-muted)]">{song.notes}</p>}

      <div className="flex flex-wrap justify-end gap-2.5 border-t border-[var(--jp-border)] pt-4">
        {semitones !== 0 && (
          <PortalButton variant="secondary" disabled={busy} onClick={() => onKeep(newKey, transposeCues(song.chord_cues, semitones))}>
            Keep it in {displayChord(newKey)}
          </PortalButton>
        )}
        <PortalButton variant="primary" onClick={onEdit}>Edit</PortalButton>
      </div>
    </div>
  );
}
