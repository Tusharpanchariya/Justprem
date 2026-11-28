/**
 * Authentic Tabla Bol Sample Registry
 *
 * References the verified recorded tabla stroke dataset:
 * Source: "Tabla strokes dataset" by Subodh Deolekar (2020), Zenodo DOI: 10.5281/zenodo.4327350
 * License: CC BY 4.0
 * Reference tuning of original recordings: C#4 (277.18 Hz)
 */

export interface TablaSample {
  id: string;
  bol: string;
  instrument: "dayan" | "bayan" | "combined";
  audioUrl: string;
  referencePitch?: number; // Frequency in Hz of original recorded instrument
  referenceNote?: string;
  duration?: number;
  soundCharacter: string;
}

export const TABLA_REFERENCE_NOTE = "C#";
export const TABLA_REFERENCE_FREQ = 277.18; // C#4

export const tablaSamples: Record<string, TablaSample> = {
  dha: {
    id: "dha",
    bol: "Dha",
    instrument: "combined",
    audioUrl: "/audio/tabla/dha.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Resonant combined stroke (Dayan rim + Bayan bass)",
  },
  dhin: {
    id: "dhin",
    bol: "Dhin",
    instrument: "combined",
    audioUrl: "/audio/tabla/dhin.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Ringing combined stroke (Dayan sur + Bayan bass)",
  },
  "dhin-na": {
    id: "dhin-na",
    bol: "Dhin-Na",
    instrument: "combined",
    audioUrl: "/audio/tabla/dhin-na.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Resonant open combined succession",
  },
  na: {
    id: "na",
    bol: "Na",
    instrument: "dayan",
    audioUrl: "/audio/tabla/na.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Open treble rim stroke (chanti / kinar)",
  },
  tin: {
    id: "tin",
    bol: "Tin",
    instrument: "dayan",
    audioUrl: "/audio/tabla/tin.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Clear ringing treble stroke on the sur (maidan)",
  },
  ta: {
    id: "ta",
    bol: "Ta",
    instrument: "dayan",
    audioUrl: "/audio/tabla/ta.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Crisp dry treble rim stroke",
  },
  tun: {
    id: "tun",
    bol: "Tun",
    instrument: "dayan",
    audioUrl: "/audio/tabla/tun.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Resonant open center stroke",
  },
  te: {
    id: "te",
    bol: "Te",
    instrument: "dayan",
    audioUrl: "/audio/tabla/te.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Muted treble stroke on syahi",
  },
  ti: {
    id: "ti",
    bol: "Ti",
    instrument: "dayan",
    audioUrl: "/audio/tabla/ti.wav",
    referencePitch: TABLA_REFERENCE_FREQ,
    referenceNote: "C#",
    soundCharacter: "Short dry treble stroke",
  },
  ge: {
    id: "ge",
    bol: "Ge",
    instrument: "bayan",
    audioUrl: "/audio/tabla/ge.wav",
    soundCharacter: "Deep resonant bass stroke with acoustic modulation",
  },
  ke: {
    id: "ke",
    bol: "Ke",
    instrument: "bayan",
    audioUrl: "/audio/tabla/ke.wav",
    soundCharacter: "Muted flat palm bass slap",
  },
  kat: {
    id: "kat",
    bol: "Kat",
    instrument: "combined",
    audioUrl: "/audio/tabla/kat.wav",
    soundCharacter: "Dry crisp rhythmic accent slap",
  },
};

