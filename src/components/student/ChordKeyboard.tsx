"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import { displayChord, getChordNotes } from "@/lib/student/musicTheory";

const StudioKeyboardPlayer = dynamic(
  () => import("@/components/student/StudioKeyboardPlayer").then((m) => m.StudioKeyboardPlayer),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] p-6 text-sm text-[var(--jp-muted)]">
        Loading the keyboard
      </div>
    ),
  },
);

/** The keys of one chord. Each time `plays` goes up, the chord sounds. */
export function ChordKeyboard({ root, chord, plays, minor }: { root: number; chord: string; plays: number; minor: boolean }) {
  const notes = useMemo(() => getChordNotes(chord), [chord]);
  const highlighted = useMemo(() => new Set(notes.pitchClasses), [notes]);
  // Only a tap plays. A new key changes the keys without a sound.
  const request = useMemo(
    () => (plays ? { key: `${plays}`, pitches: notes.pitchClasses, durationMs: 1400 } : null),
    [plays, notes],
  );
  return (
    <StudioKeyboardPlayer
      rootSemitone={root}
      minor={minor}
      highlightedPitches={highlighted}
      chordNotesToPreview={notes.pitchClasses}
      autoPreviewRequest={request}
      label={`${displayChord(chord)} (${notes.noteNames.map(displayChord).join(" – ")})`}
    />
  );
}
