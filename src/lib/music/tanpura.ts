import { CHROMATIC_SCALES } from "@/lib/music/scale-reference";

/** The recording is tuned to C. */
export const TANPURA_URL = "/sounds/course/recorded-tanpura/course-tanpura-c.mp3";

/** Playing speed that tunes the recording to another Sa: up to F♯, and down for G to B, so it is never far from C. */
export function tanpuraRateForSemitone(semitone: number) {
  const steps = ((semitone % 12) + 12) % 12;
  return 2 ** ((steps > 6 ? steps - 12 : steps) / 12);
}

export const tanpuraRateForNote = (note: string) =>
  tanpuraRateForSemitone(CHROMATIC_SCALES.findIndex((scale) => scale === note));
