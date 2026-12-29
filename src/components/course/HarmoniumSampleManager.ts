export type ReedConfiguration = "recorded" | "single-reed" | "double-reed" | "triple-reed" | "bass" | "treble";

export type HarmoniumSampleSet = {
  id: ReedConfiguration;
  label: string;
  /** Map scientific-pitch note names (for example C3) to verified public asset URLs. */
  samples: Readonly<Record<string, string>>;
};

// Every third note, in small files, so that a phone can play after 1.3 MB instead of 8. The notes between are
// tuned from their neighbour. The full set stays in /sounds/harmonium/recorded.
const RECORDED_NOTE_FILES = [
  "C2", "Ds2", "Fs2", "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "G4", "A4", "C5",
];
const recordedHarmoniumSamples = Object.fromEntries(RECORDED_NOTE_FILES.map((fileNote) => {
  const toneNote = fileNote.replace("s", "#");
  return [toneNote, `/sounds/harmonium/light/${fileNote}.mp3`];
}));

// This is a generic recorded harmonium set; its source does not identify reed count or register.
export const HARMONIUM_SAMPLE_SETS: readonly HarmoniumSampleSet[] = [
  { id: "recorded", label: "Recorded harmonium", samples: recordedHarmoniumSamples },
  { id: "single-reed", label: "Single reed", samples: {} },
  { id: "double-reed", label: "Double reed", samples: {} },
  { id: "triple-reed", label: "Triple reed", samples: {} },
  { id: "bass", label: "Bass harmonium", samples: {} },
  { id: "treble", label: "Treble harmonium", samples: {} },
];

export class MissingHarmoniumSamplesError extends Error {
  constructor(readonly configuration: ReedConfiguration) {
    super(`No licensed harmonium recordings are configured for ${configuration}.`);
    this.name = "MissingHarmoniumSamplesError";
  }
}

export function getSampleSet(configuration: ReedConfiguration) {
  return HARMONIUM_SAMPLE_SETS.find((sampleSet) => sampleSet.id === configuration)!;
}

export function getMissingSampleSets() {
  return HARMONIUM_SAMPLE_SETS.filter((sampleSet) => Object.keys(sampleSet.samples).length === 0);
}
