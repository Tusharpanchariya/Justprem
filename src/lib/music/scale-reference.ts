/**
 * Scale Reference & Pitch Tuning Mathematics for Harmonium & Tabla
 *
 * Maps all 12 chromatic harmonium scales to authentic Dayan frequencies.
 * Computes exact playback rate multipliers relative to the recorded C# master tabla.
 */

export const CHROMATIC_SCALES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

export type ChromaticScale = (typeof CHROMATIC_SCALES)[number];

export const RECORDED_MASTER_PITCH_HZ = 277.18; // C#4 reference of the master dataset

// Dayan acoustic frequencies in natural musical registers (G3 to F#4)
export const DAYAN_SCALE_FREQUENCIES: Record<ChromaticScale, number> = {
  C: 261.63, // C4
  "C#": 277.18, // C#4 (Original recording reference)
  D: 293.66, // D4
  "D#": 311.13, // D#4
  E: 329.63, // E4
  F: 349.23, // F4
  "F#": 369.99, // F#4
  G: 196.0, // G3 (Standard low-range Dayan)
  "G#": 207.65, // G#3
  A: 220.0, // A3 (Standard mid-range Dayan)
  "A#": 233.08, // A#3
  B: 246.94, // B3
};

/**
 * Standardize any incoming scale or note string (e.g. "C♯", "D♯ / E♭", "Bb")
 */
export function normalizeHarmoniumScale(raw: string): ChromaticScale {
  if (!raw) return "C";
  const cleaned = raw
    .trim()
    .replace(/♯/g, "#")
    .replace(/♭/g, "b");

  const primary = cleaned.split("/")[0].trim();

  const flatMap: Record<string, ChromaticScale> = {
    Db: "C#",
    Eb: "D#",
    Gb: "F#",
    Ab: "G#",
    Bb: "A#",
  };

  if (flatMap[primary]) return flatMap[primary];
  if (CHROMATIC_SCALES.includes(primary as ChromaticScale)) {
    return primary as ChromaticScale;
  }

  for (const scale of CHROMATIC_SCALES) {
    if (primary.startsWith(scale)) return scale;
  }

  return "C";
}

/**
 * Calculate Dayan pitch shift playback rate multiplier relative to C#4 recording
 */
export function getDayanPlaybackRate(targetScale: ChromaticScale): {
  frequency: number;
  multiplier: number;
  semitonesFromRecorded: number;
} {
  const norm = normalizeHarmoniumScale(targetScale);
  const targetFreq = DAYAN_SCALE_FREQUENCIES[norm];
  const multiplier = targetFreq / RECORDED_MASTER_PITCH_HZ;
  const semitonesFromRecorded = Math.round(12 * Math.log2(multiplier));

  return {
    frequency: Math.round(targetFreq * 10) / 10,
    multiplier,
    semitonesFromRecorded,
  };
}

