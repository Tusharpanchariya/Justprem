"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Crosshair } from "lucide-react";
import styles from "./HarmoniumScalesLibrary.module.css";
import { chordsOfKey, useHarmoniumTyping } from "./useHarmoniumTyping";

const BLACK_PITCHES = new Set([1, 3, 6, 8, 10]);
const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;
const noteName = (midi: number) => `${NAMES[pitchClass(midi)]}${Math.floor(midi / 12) - 1}`;

export type SwaraKind = "sa" | "shuddha" | "komal" | "tivra";

export type SwaraData = {
  interval: number;
  token: string;
  name: string;
  kind: SwaraKind;
  full: string;
  devanagari: string;
  role: string;
};

export const SWARA_DATA: readonly SwaraData[] = [
  { interval: 0, token: "Sa", name: "Sa", kind: "sa", full: "Sa (ṣaḍja)", devanagari: "षड्ज", role: "Tonic / Home Note" },
  { interval: 1, token: "re", name: "Komal Re", kind: "komal", full: "Komal Re (ṛṣabha)", devanagari: "कोमल ऋषभ", role: "Flat 2nd" },
  { interval: 2, token: "Re", name: "Shuddha Re", kind: "shuddha", full: "Shuddha Re (ṛṣabha)", devanagari: "शुद्ध ऋषभ", role: "Natural 2nd" },
  { interval: 3, token: "ga", name: "Komal Ga", kind: "komal", full: "Komal Ga (gāndhāra)", devanagari: "कोमल गान्धार", role: "Flat 3rd" },
  { interval: 4, token: "Ga", name: "Shuddha Ga", kind: "shuddha", full: "Shuddha Ga (gāndhāra)", devanagari: "शुद्ध गान्धार", role: "Natural 3rd" },
  { interval: 5, token: "Ma", name: "Shuddha Ma", kind: "shuddha", full: "Shuddha Ma (madhyama)", devanagari: "शुद्ध मध्यम", role: "Natural 4th" },
  { interval: 6, token: "Ma′", name: "Tīvra Ma", kind: "tivra", full: "Tīvra Ma (madhyama)", devanagari: "तीव्र मध्यम", role: "Sharp 4th" },
  { interval: 7, token: "Pa", name: "Pa", kind: "shuddha", full: "Pa (pañchama)", devanagari: "पञ्चम", role: "Pure 5th" },
  { interval: 8, token: "dha", name: "Komal Dha", kind: "komal", full: "Komal Dha (dhaivata)", devanagari: "कोमल धैवत", role: "Flat 6th" },
  { interval: 9, token: "Dha", name: "Shuddha Dha", kind: "shuddha", full: "Shuddha Dha (dhaivata)", devanagari: "शुद्ध धैवत", role: "Natural 6th" },
  { interval: 10, token: "ni", name: "Komal Ni", kind: "komal", full: "Komal Ni (niṣāda)", devanagari: "कोमल निषाद", role: "Flat 7th" },
  { interval: 11, token: "Ni", name: "Shuddha Ni", kind: "shuddha", full: "Shuddha Ni (niṣāda)", devanagari: "शुद्ध निषाद", role: "Natural 7th" },
] as const;

export type KeyboardDisplayMode = "both" | "swaras" | "notes";

type Props = {
  octave: number;
  root: number;
  rootLabel?: string;
  rootMidi?: number;
  selectedPitches: ReadonlySet<number>;
  selectedNotes?: ReadonlySet<number>;
  showSwaras?: boolean;
  displayMode?: KeyboardDisplayMode;
  /** The key is minor: its chords on 1 to 7 are the minor ones. */
  minor?: boolean;
  activeNotes: ReadonlySet<number>;
  onAttack: (midi: number) => void;
  onRelease: (midi: number) => void;
};

export function HarmoniumKeyboard({
  octave,
  root,
  rootLabel = "Sa",
  rootMidi,
  selectedPitches,
  selectedNotes,
  showSwaras = true,
  displayMode = "both",
  minor = false,
  activeNotes,
  onAttack,
  onRelease,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const notes = Array.from({ length: 25 }, (_, index) => 60 + (octave - 4) * 12 + index);
  const baseRootMidi = 60 + (octave - 4) * 12 + root;

  const lowest = notes[0];

  // What holds each note down: a finger, the mouse or a key. A note stops when the last of them lets go.
  const held = useRef(new Map<string, number[]>());
  const isHeld = (midi: number) => [...held.current.values()].some((midis) => midis.includes(midi));

  const press = (source: string, midis: number[]) => {
    if (held.current.has(source)) return;
    const fresh = midis.filter((midi) => !isHeld(midi));
    held.current.set(source, midis);
    fresh.forEach(onAttack);
  };
  const release = (source: string) => {
    const midis = held.current.get(source);
    if (!midis) return;
    held.current.delete(source);
    midis.filter((midi) => !isHeld(midi)).forEach(onRelease);
  };
  const releaseAll = () => [...held.current.keys()].forEach(release);

  const chords = chordsOfKey(root, minor, lowest);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { used, letterFor, letterOf } = useHarmoniumTyping({
    wrapper: wrapperRef,
    lowest,
    highest: notes[notes.length - 1],
    chords,
    press,
    release,
    releaseAll,
  });

  const playProps = (midis: number[]) => {
    const own = `focus:${midis.join()}`;
    const letGo = (event: PointerEvent<HTMLButtonElement>) => release(`pointer:${event.pointerId}`);
    return {
      onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press(`pointer:${event.pointerId}`, midis);
      },
      onPointerUp: letGo,
      onPointerCancel: letGo,
      onLostPointerCapture: letGo,
      onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.code !== "Space" && event.code !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) press(own, midis);
      },
      onKeyUp: (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.code !== "Space" && event.code !== "Enter") return;
        event.preventDefault();
        release(own);
      },
      onBlur: () => release(own),
    };
  };
  const letterCap = (midi: number) => {
    const letter = letterOf(midi);
    return letter && <kbd className={styles["jp-key-letter"]} aria-hidden="true">{letter}</kbd>;
  };

  const scrollByAmount = (offset: number) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  const scrollToRoot = () => {
    if (!scrollRef.current) return;
    const targetKey = scrollRef.current.querySelector<HTMLElement>('[data-is-root="true"]');
    if (targetKey) {
      const containerRect = scrollRef.current.getBoundingClientRect();
      const keyRect = targetKey.getBoundingClientRect();
      const scrollPos =
        scrollRef.current.scrollLeft +
        (keyRect.left - containerRect.left) -
        containerRect.width / 2 +
        keyRect.width / 2;
      scrollRef.current.scrollTo({ left: Math.max(0, scrollPos), behavior: "smooth" });
    }
  };

  return (
    <div ref={wrapperRef} className={`${styles["jp-keyboard-wrapper"]} ${used ? styles["has-keys"] : ""}`}>
      {/* Mobile Scroll Assistant Bar */}
      <div className={styles["jp-keyboard-nav-mobile"]}>
        <button
          type="button"
          onClick={() => scrollByAmount(-220)}
          className={styles["jp-keyboard-nav-btn"]}
          aria-label="Scroll to lower notes"
        >
          <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
          <span>Lower</span>
        </button>
        <button
          type="button"
          onClick={scrollToRoot}
          className={`${styles["jp-keyboard-nav-btn"]} ${styles["jp-keyboard-nav-btn--sa"]}`}
          aria-label="Center on Sa key"
        >
          <Crosshair className="h-3.5 w-3.5 shrink-0" />
          <span>Sa ({NAMES[root]})</span>
        </button>
        <button
          type="button"
          onClick={() => scrollByAmount(220)}
          className={styles["jp-keyboard-nav-btn"]}
          aria-label="Scroll to higher notes"
        >
          <span>Higher</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>

      {/* Main Harmonium Chassis & Key Bed */}
      <div className={styles["jp-harmonium-chassis"]} ref={scrollRef}>
        {/* Authentic Harmonium Red Velvet Felt Damper Strip */}
        <div className={styles["jp-harmonium-felt"]} aria-hidden="true">
          <div className={styles["jp-harmonium-felt-texture"]} />
        </div>

        {/* Keyboard Surface */}
        <div className={styles["jp-scales__keyboard"]} role="group" aria-label="Interactive 25-key Harmonium Keyboard">
          {/* White Keys Layer */}
          {notes
            .filter((midi) => !BLACK_PITCHES.has(pitchClass(midi)))
            .map((midi) => {
              const pc = pitchClass(midi);
              const active = activeNotes.has(midi);
              const selected = selectedNotes ? selectedNotes.has(midi) : selectedPitches.has(pc);
              const isRoot = rootMidi === undefined ? pc === root : midi === rootMidi;
              const isHigherSa = isRoot && midi > baseRootMidi;
              const interval = (pc - root + 12) % 12;
              const swara = SWARA_DATA[interval];
              const token = isHigherSa ? "Sa′" : isRoot ? rootLabel : swara.token;
              const swaraKind = isRoot ? "sa" : swara.kind;

              return (
                <button
                  key={midi}
                  type="button"
                  data-is-root={isRoot ? "true" : undefined}
                  className={`
                    ${styles["jp-scales__white-key"]}
                    ${selected ? styles["is-in-scale"] : styles["is-out-of-scale"]}
                    ${selected ? styles[`jp-swara-bg--${swaraKind}`] : ""}
                    ${isRoot ? styles["is-root"] : ""}
                    ${active ? styles["is-active"] : ""}
                  `}
                  aria-label={`Play ${noteName(midi)}${selected ? ` · ${isHigherSa ? "Higher Sa (Taar Shadja)" : swara.full}` : ""}`}
                  aria-pressed={active}
                  {...playProps([midi])}
                >
                  <div className={styles["jp-key-badge-container"]}>
                    {letterCap(midi)}
                    {/* Swara Badge */}
                    {selected && showSwaras && displayMode !== "notes" && (
                      <span
                        className={`
                          ${styles["jp-swara-badge"]}
                          ${styles[`jp-swara-badge--${swaraKind}`]}
                        `}
                      >
                        {token}
                      </span>
                    )}

                    {/* Western Note Name */}
                    {displayMode !== "swaras" && (
                      <span
                        className={`
                          ${styles["jp-scales__key-note"]}
                          ${selected ? styles["jp-scales__key-note--selected"] : styles["jp-scales__key-note--muted"]}
                        `}
                      >
                        {NAMES[pc]}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}

          {/* Black Keys Layer */}
          <div className={styles["jp-scales__black-layer"]}>
            {notes
              .filter((midi) => BLACK_PITCHES.has(pitchClass(midi)))
              .map((midi) => {
                const pc = pitchClass(midi);
                const whiteBefore = notes.filter((note) => note < midi && !BLACK_PITCHES.has(pitchClass(note))).length;
                const active = activeNotes.has(midi);
                const selected = selectedNotes ? selectedNotes.has(midi) : selectedPitches.has(pc);
                const isRoot = rootMidi === undefined ? pc === root : midi === rootMidi;
                const isHigherSa = isRoot && midi > baseRootMidi;
                const interval = (pc - root + 12) % 12;
                const swara = SWARA_DATA[interval];
                const token = isHigherSa ? "Sa′" : isRoot ? rootLabel : swara.token;
                const swaraKind = isRoot ? "sa" : swara.kind;

                return (
                  <button
                    key={midi}
                    type="button"
                    data-is-root={isRoot ? "true" : undefined}
                    style={{ left: `calc(${whiteBefore} * (100% / 15) - (100% / 15 * 0.31))` }}
                    className={`
                      ${styles["jp-scales__black-key"]}
                      ${selected ? styles["is-in-scale"] : styles["is-out-of-scale"]}
                      ${selected ? styles[`jp-swara-bg--${swaraKind}`] : ""}
                      ${isRoot ? styles["is-root"] : ""}
                      ${active ? styles["is-active"] : ""}
                    `}
                    aria-label={`Play ${noteName(midi)}${selected ? ` · ${isHigherSa ? "Higher Sa (Taar Shadja)" : swara.full}` : ""}`}
                    aria-pressed={active}
                    {...playProps([midi])}
                  >
                    <div className={styles["jp-key-badge-container"]}>
                      {letterCap(midi)}
                      {/* Swara Badge */}
                      {selected && showSwaras && displayMode !== "notes" && (
                        <span
                          className={`
                            ${styles["jp-swara-badge"]}
                            ${styles["jp-swara-badge--black"]}
                            ${styles[`jp-swara-badge--${swaraKind}`]}
                          `}
                        >
                          {token}
                        </span>
                      )}

                      {/* Western Note Name */}
                      {displayMode !== "swaras" && (
                        <span
                          className={`
                            ${styles["jp-scales__key-note"]}
                            ${styles["jp-scales__key-note--black"]}
                            ${selected ? styles["jp-scales__key-note--selected"] : styles["jp-scales__key-note--muted"]}
                          `}
                        >
                          {NAMES[pc]}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>

        {/* Lower Octave Label Bar */}
        <div className={styles["jp-harmonium-octaves"]} aria-hidden="true">
          <div className={styles["jp-harmonium-octave-zone"]}>
            <span>Mandra Saptak (Lower Octave)</span>
          </div>
          <div className={styles["jp-harmonium-octave-zone"]}>
            <span>Madhya Saptak (Middle Octave)</span>
          </div>
          <div className={styles["jp-harmonium-octave-zone-end"]}>
            <span>Taar Sa (High)</span>
          </div>
        </div>
      </div>

      {/* The chords of this key: hold a button, or a number on the computer keyboard */}
      <div className={styles["jp-key-chords"]} role="group" aria-label={`Chords in ${NAMES[pitchClass(root)]} ${minor ? "minor" : "major"}`}>
        {chords.map((chord, index) => (
          <button key={chord.name} type="button" className={styles["jp-key-chord"]} {...playProps(chord.midis)}>
            <kbd className={styles["jp-key-letter"]} aria-hidden="true">{index + 1}</kbd>
            <span>{chord.name}</span>
          </button>
        ))}
      </div>
      <p className={styles["jp-typing-tip"]}>
        Play from your computer keyboard: the letters on the keys play the notes, and <kbd>1</kbd> to <kbd>7</kbd> play
        the chords. Hold several together. <kbd>{letterFor("KeyZ")}</kbd> and <kbd>{letterFor("KeyX")}</kbd> move the
        letters lower and higher.
      </p>
      <p className={styles["jp-touch-tip"]}>
        Press several keys together, or hold a chord. A connected keyboard plays too: A, S, D for notes, 1 to 7 for chords.
      </p>
    </div>
  );
}
