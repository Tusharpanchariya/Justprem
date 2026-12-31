"use client";

import { useEffect, useEffectEvent, useState } from "react";

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

/**
 * Musical Typing, laid out as in GarageBand and Logic Pro: the A row plays the white keys, the row above it
 * the black keys. The places on the keyboard count, not the letters, so it also fits AZERTY and QWERTZ.
 */
const NOTE_CODES = [
  "KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY",
  "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon", "Quote",
];
const LETTERS: Record<string, string> = { Semicolon: ";", Quote: "'" };
const NON_TEXT_INPUTS = new Set(["range", "checkbox", "radio", "button", "submit", "reset"]);

export type TypingChord = { name: string; midis: number[] };

/** The seven chords of the key, each with its root in the lowest octave shown. */
export function chordsOfKey(root: number, minor: boolean, lowest: number): TypingChord[] {
  const scale = minor ? MINOR : MAJOR;
  const step = (index: number) => scale[index % 7] + 12 * Math.floor(index / 7);
  return scale.map((interval, degree) => {
    const third = step(degree + 2) - interval;
    const fifth = step(degree + 4) - interval;
    const pitch = (((root + interval) % 12) + 12) % 12;
    const base = lowest + pitch;
    return {
      name: `${NAMES[pitch]}${fifth === 6 ? "°" : third === 3 ? "m" : ""}`,
      midis: [base, base + third, base + fifth],
    };
  });
}

/** Typing in a form field must never play a note. */
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.has(target.type);
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
}

/** If a page shows several keyboards, the keys play the one opened or touched last. */
const keyboards: object[] = [];

type LayoutNavigator = Navigator & { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } };

export function useHarmoniumTyping({
  wrapper,
  lowest,
  highest,
  chords,
  press,
  release,
  releaseAll,
}: {
  wrapper: React.RefObject<HTMLElement | null>;
  lowest: number;
  highest: number;
  chords: TypingChord[];
  press: (source: string, midis: number[]) => void;
  release: (source: string) => void;
  releaseAll: () => void;
}) {
  const [shift, setShift] = useState(0);
  const [used, setUsed] = useState(false);
  const [layout, setLayout] = useState<ReadonlyMap<string, string> | null>(null);

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      // macOS sends no key-up while Command is held, so a held note would never stop.
      releaseAll();
      return;
    }
    if (event.defaultPrevented || event.isComposing || isTyping(event.target)) return;
    const dialog = document.querySelector('[aria-modal="true"]');
    if (dialog && !dialog.contains(wrapper.current)) return;

    const note = NOTE_CODES.indexOf(event.code);
    const digit = /^Digit([1-7])$/.exec(event.code);
    const moves = event.code === "KeyZ" || event.code === "KeyX";
    if (note < 0 && !digit && !moves) return;
    event.preventDefault();
    if (event.repeat) return;
    setUsed(true);
    if (moves) {
      setShift(event.code === "KeyX" ? 12 : 0);
    } else if (digit) {
      press(event.code, chords[Number(digit[1]) - 1].midis);
    } else if (lowest + shift + note <= highest) {
      press(event.code, [lowest + shift + note]);
    }
  });
  const onKeyUp = useEffectEvent((event: KeyboardEvent) => release(event.code));
  const onLeave = useEffectEvent(() => releaseAll());

  useEffect(() => {
    const id = {};
    keyboards.push(id);
    const element = wrapper.current;
    let usingPointer = false;
    const isCurrent = () => keyboards[keyboards.length - 1] === id;
    const keyDown = (event: KeyboardEvent) => {
      usingPointer = false;
      if (isCurrent()) onKeyDown(event);
    };
    const keyUp = (event: KeyboardEvent) => onKeyUp(event);
    const leave = () => onLeave();
    const visibility = () => {
      if (document.hidden) onLeave();
    };
    const claim = () => {
      keyboards.splice(keyboards.indexOf(id), 1);
      keyboards.push(id);
    };
    const pointerDown = () => {
      usingPointer = true;
    };
    // After choosing from a menu with the mouse, the menu keeps the focus and would swallow the letters.
    const change = (event: Event) => {
      if (usingPointer && event.target instanceof HTMLSelectElement) event.target.blur();
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("pointerdown", pointerDown, true);
    document.addEventListener("change", change);
    element?.addEventListener("pointerdown", claim);
    return () => {
      keyboards.splice(keyboards.indexOf(id), 1);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("pointerdown", pointerDown, true);
      document.removeEventListener("change", change);
      element?.removeEventListener("pointerdown", claim);
    };
  }, [wrapper]);

  // Where the browser can tell, show the letters printed on this person's own keyboard.
  useEffect(() => {
    let gone = false;
    (navigator as LayoutNavigator).keyboard
      ?.getLayoutMap?.()
      .then((map) => {
        if (!gone) setLayout(map);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, []);

  const letterFor = (code: string) => (layout?.get(code) ?? LETTERS[code] ?? code.replace("Key", "")).toUpperCase();
  const letterOf = (midi: number) => {
    const code = NOTE_CODES[midi - lowest - shift];
    return code ? letterFor(code) : null;
  };

  return { used, letterFor, letterOf };
}
