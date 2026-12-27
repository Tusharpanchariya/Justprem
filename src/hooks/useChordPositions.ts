"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChordPositions } from "@/components/student/KirtanLine";
import { studentApiFetch } from "@/lib/student/clientDataCache";

type AllPositions = Record<string, ChordPositions>;

const storageKey = (studentId: string) => `jp-chord-positions:${studentId}`;

function readDevice(studentId: string): AllPositions {
  try {
    return JSON.parse(localStorage.getItem(storageKey(studentId)) ?? "{}") as AllPositions;
  } catch {
    return {};
  }
}

const store = (kirtanId: string, positions: ChordPositions) =>
  studentApiFetch("/api/student/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save_chord_positions", kirtanId, positions }),
    keepalive: true,
  }).catch(() => {});

/** Chords the student moved, kept with the account and, as a second copy, on this device. */
export function useChordPositions(studentId: string | undefined, fromAccount: AllPositions | undefined) {
  const [all, setAll] = useState<AllPositions>({});
  const waiting = useRef(new Map<string, { timer: number; positions: ChordPositions }>());

  useEffect(() => {
    if (!studentId) return;
    // The device copy exists only in the browser, so it is read after the page has loaded.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAll({ ...readDevice(studentId), ...fromAccount });
  }, [studentId, fromAccount]);

  useEffect(() => {
    const unsaved = waiting.current;
    return () => {
      unsaved.forEach(({ timer, positions }, kirtanId) => {
        window.clearTimeout(timer);
        void store(kirtanId, positions);
      });
      unsaved.clear();
    };
  }, []);

  const save = useCallback(
    (kirtanId: string, positions: ChordPositions) => {
      if (!studentId) return;
      setAll((now) => ({ ...now, [kirtanId]: positions }));
      const device = { ...readDevice(studentId), [kirtanId]: positions };
      if (!Object.keys(positions).length) delete device[kirtanId];
      try {
        localStorage.setItem(storageKey(studentId), JSON.stringify(device));
      } catch {
        // A full or private browser: the account still keeps them.
      }
      // One request after the last move, not one for every pixel.
      window.clearTimeout(waiting.current.get(kirtanId)?.timer);
      const timer = window.setTimeout(() => {
        waiting.current.delete(kirtanId);
        void store(kirtanId, positions);
      }, 800);
      waiting.current.set(kirtanId, { timer, positions });
    },
    [studentId],
  );

  return { all, save };
}
