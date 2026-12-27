import { CHROMATIC_SCALES, type ChromaticScale } from "@/lib/music/scale-reference";

export const SWARA_LABELS = [
  "Sa",
  "re",
  "Re",
  "ga",
  "Ga",
  "Ma",
  "Ma′",
  "Pa",
  "dha",
  "Dha",
  "ni",
  "Ni",
] as const;

const ENHARMONIC_TO_SHARP: Record<string, ChromaticScale> = {
  C: "C",
  "B#": "C",
  "C#": "C#",
  DB: "C#",
  D: "D",
  "D#": "D#",
  EB: "D#",
  E: "E",
  FB: "E",
  F: "F",
  "E#": "F",
  "F#": "F#",
  GB: "F#",
  G: "G",
  "G#": "G#",
  AB: "G#",
  A: "A",
  "A#": "A#",
  BB: "A#",
  B: "B",
  CB: "B",
};

export function normalizeNoteToken(raw: string): ChromaticScale {
  const cleaned = raw.trim().replace(/♯/g, "#").replace(/♭/g, "b").toUpperCase();
  return ENHARMONIC_TO_SHARP[cleaned] || "C";
}

export function noteToSemitone(note: string): number {
  const norm = normalizeNoteToken(note);
  return CHROMATIC_SCALES.indexOf(norm);
}

export function semitoneToNote(semitone: number): ChromaticScale {
  return CHROMATIC_SCALES[((semitone % 12) + 12) % 12];
}

export function extractKeyRootAndQuality(keyString: string): {
  root: ChromaticScale;
  quality: "Major" | "Minor";
} {
  const trimmed = keyString.trim();
  const isMinor = /minor|\bm\b/i.test(trimmed);
  const rootMatch = trimmed.match(/^([A-Ga-g][#♯b♭]?)/);
  const root = rootMatch ? normalizeNoteToken(rootMatch[1]) : "C";
  return { root, quality: isMinor ? "Minor" : "Major" };
}

export function transposeNote(note: string, semitones: number): ChromaticScale {
  return semitoneToNote(noteToSemitone(note) + semitones);
}

/** Black keys are written with the sharp sign, as in the lessons: "A#" is shown as "A♯". */
export const displayChord = (symbol: string) => symbol.replace(/#/g, "♯");

/**
 * Musically transposes chord symbols including quality suffixes and slash basses (e.g. C, Am, Dm7, G/B, Bb).
 */
export function transposeChordSymbol(chord: string, semitones: number): string {
  const trimmed = chord.trim();
  if (!trimmed || semitones === 0) return trimmed;

  const [mainPart, bassPart] = trimmed.split("/");
  const mainMatch = mainPart.match(/^([A-Ga-g][#♯b♭]?)(.*)$/);
  if (!mainMatch) return trimmed;

  const newRoot = transposeNote(mainMatch[1], semitones);
  const suffix = mainMatch[2] || "";

  if (bassPart) {
    const bassMatch = bassPart.match(/^([A-Ga-g][#♯b♭]?)(.*)$/);
    if (bassMatch) {
      const newBass = transposeNote(bassMatch[1], semitones);
      return `${newRoot}${suffix}/${newBass}${bassMatch[2] || ""}`;
    }
  }

  return `${newRoot}${suffix}`;
}

export function getChordNotes(chordSymbol: string): {
  root: ChromaticScale;
  quality: "Major" | "Minor" | "Diminished" | "Suspended";
  pitchClasses: number[];
  noteNames: ChromaticScale[];
} {
  const base = chordSymbol.split("/")[0].trim();
  const match = base.match(/^([A-Ga-g][#♯b♭]?)(.*)$/);
  const root = match ? normalizeNoteToken(match[1]) : "C";
  const suffix = (match?.[2] || "").toLowerCase();

  let intervals = [0, 4, 7];
  let quality: "Major" | "Minor" | "Diminished" | "Suspended" = "Major";

  if (suffix.startsWith("dim") || suffix.includes("°")) {
    intervals = [0, 3, 6];
    quality = "Diminished";
  } else if (suffix.startsWith("sus4")) {
    intervals = [0, 5, 7];
    quality = "Suspended";
  } else if (suffix.startsWith("sus2")) {
    intervals = [0, 2, 7];
    quality = "Suspended";
  } else if (suffix.startsWith("m") && !suffix.startsWith("maj")) {
    intervals = [0, 3, 7];
    quality = "Minor";
  }

  if (suffix.includes("7") && !intervals.includes(10) && !suffix.includes("maj7")) {
    intervals.push(10);
  }

  const rootSemi = noteToSemitone(root);
  const pitchClasses = intervals.map((step) => (rootSemi + step) % 12);
  const noteNames = pitchClasses.map((pc) => semitoneToNote(pc));

  return { root, quality, pitchClasses, noteNames };
}

export function getChordFamilyForKey(rootNote: string, quality: "Major" | "Minor") {
  const rootSemi = noteToSemitone(rootNote);
  if (quality === "Major") {
    const specs = [
      { roman: "I", offset: 0, suffix: "", role: "Home / Tonic" },
      { roman: "ii", offset: 2, suffix: "m", role: "Gentle Motion" },
      { roman: "iii", offset: 4, suffix: "m", role: "Mediant Color" },
      { roman: "IV", offset: 5, suffix: "", role: "Expansive Subdominant" },
      { roman: "V", offset: 7, suffix: "", role: "Devotional Lift / Dominant" },
      { roman: "vi", offset: 9, suffix: "m", role: "Relative Minor Heart" },
      { roman: "vii°", offset: 11, suffix: "dim", role: "Leading Tone" },
    ];
    return specs.map((s) => {
      const symbol = `${semitoneToNote(rootSemi + s.offset)}${s.suffix}`;
      return { ...s, symbol, ...getChordNotes(symbol) };
    });
  }

  const specs = [
    { roman: "i", offset: 0, suffix: "m", role: "Home / Minor Tonic" },
    { roman: "ii°", offset: 2, suffix: "dim", role: "Soft Tension" },
    { roman: "III", offset: 3, suffix: "", role: "Relative Major Light" },
    { roman: "iv", offset: 5, suffix: "m", role: "Deep Yearning" },
    { roman: "v", offset: 7, suffix: "m", role: "Natural Minor Dominant" },
    { roman: "V (Harmonic)", offset: 7, suffix: "", role: "Bhajan Lift Dominant" },
    { roman: "VI", offset: 8, suffix: "", role: "Warm Resolve" },
    { roman: "VII", offset: 10, suffix: "", role: "Folk / Kirtan Return" },
  ];
  return specs.map((s) => {
    const symbol = `${semitoneToNote(rootSemi + s.offset)}${s.suffix}`;
    return { ...s, symbol, ...getChordNotes(symbol) };
  });
}

export function getSwaraLabelForPitch(pitchClass: number, saRootSemitone: number): string {
  const diff = ((pitchClass - saRootSemitone) % 12 + 12) % 12;
  return SWARA_LABELS[diff] || "Sa";
}
