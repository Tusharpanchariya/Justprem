"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { KirtanLyricLine } from "@/lib/student/catalogData";
import { displayChord, transposeChordSymbol } from "@/lib/student/musicTheory";

/** How far each chord was moved, in widths of the letter size, so it fits every screen. Key: "line:word". */
export type ChordPositions = Record<string, number>;

const KEY_STEP = 0.25;
const HANDLE = "[data-chord]";

/** One line of a kirtan: the words, with each chord above the word where it changes. */
export function KirtanLine({
  line,
  semitones,
  activeChord,
  moving,
  positions,
  onChord,
  onMove,
  onWord,
  chordLabel = "Play",
}: {
  line: Pick<KirtanLyricLine, "line_order" | "segments">;
  semitones: number;
  activeChord: string;
  moving: boolean;
  positions: ChordPositions;
  onChord: (chord: string, key: string) => void;
  onMove: (key: string, offset: number) => void;
  /** In the song editor: puts a chord above this word. */
  onWord?: (key: string) => void;
  /** What a tap on a chord does, for screen readers. */
  chordLabel?: string;
}) {
  const row = useRef<HTMLParagraphElement>(null);
  const drag = useRef<{ key: string; startX: number; from: number } | null>(null);

  const letterSize = () => (row.current ? parseFloat(getComputedStyle(row.current).fontSize) : 24);

  /** Keeps a chord inside its line, also on a narrower screen than the one it was moved on. */
  const withinLine = (chord: HTMLElement, pixels: number) => {
    const word = chord.parentElement as HTMLElement;
    const width = row.current?.clientWidth ?? Infinity;
    return Math.min(Math.max(pixels, -word.offsetLeft), Math.max(0, width - word.offsetLeft - chord.offsetWidth));
  };

  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    const place = () => {
      const size = letterSize();
      element.querySelectorAll<HTMLElement>(HANDLE).forEach((chord) => {
        chord.style.translate = `${withinLine(chord, (positions[chord.dataset.chord as string] ?? 0) * size)}px`;
      });
    };
    place();
    const resize = new ResizeObserver(place);
    resize.observe(element);
    return () => resize.disconnect();
  }, [positions, semitones, line]);

  const move = (chord: HTMLElement, key: string, pixels: number) =>
    onMove(key, Math.round((withinLine(chord, pixels) / letterSize()) * 100) / 100);

  const startDrag = (event: PointerEvent<HTMLButtonElement>, key: string) => {
    if (!moving || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { key, startX: event.clientX, from: (positions[key] ?? 0) * letterSize() };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, key: string) => {
    const way = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!moving || !way) return;
    event.preventDefault();
    move(event.currentTarget, key, ((positions[key] ?? 0) + way * KEY_STEP) * letterSize());
  };

  return (
    <p ref={row} className="relative flex flex-wrap gap-x-[0.45em] gap-y-2 font-serif text-2xl leading-tight text-[var(--jp-ink)] sm:text-[1.75rem]">
      {line.segments.map((segment, index) => {
        const key = `${line.line_order}:${index}`;
        const chord = segment.chord ? transposeChordSymbol(segment.chord, semitones) : null;
        return (
          <span key={key} className="inline-flex flex-col items-start">
            {chord ? (
              <button
                type="button"
                data-chord={key}
                onClick={() => onChord(chord, key)}
                onPointerDown={(event) => startDrag(event, key)}
                onPointerMove={(event) => {
                  if (drag.current?.key === key) move(event.currentTarget, key, drag.current.from + event.clientX - drag.current.startX);
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                onKeyDown={(event) => onKeyDown(event, key)}
                aria-label={moving ? `Move ${displayChord(chord)} with the left and right arrow keys` : `${chordLabel} ${displayChord(chord)}`}
                className={`jp-notation relative z-10 -mx-1.5 min-h-9 min-w-9 rounded-md px-1.5 text-left text-base font-semibold transition-colors ${
                  moving
                    ? "cursor-ew-resize touch-pan-y select-none bg-[var(--jp-sage)] text-[var(--jp-ink)]"
                    : chord === activeChord
                      ? "cursor-pointer text-[var(--jp-copper-ink)] underline decoration-2 underline-offset-4"
                      : "cursor-pointer text-[var(--jp-copper-ink)] hover:underline"
                }`}
              >
                {displayChord(chord)}
              </button>
            ) : (
              <span aria-hidden="true" className="min-h-9" />
            )}
            {onWord && segment.text ? (
              <button type="button" onClick={() => onWord(key)} className="min-h-11 min-w-8 cursor-pointer rounded-md text-left hover:bg-[var(--jp-sage)]">
                {segment.text}
              </button>
            ) : (
              segment.text
            )}
          </span>
        );
      })}
    </p>
  );
}
