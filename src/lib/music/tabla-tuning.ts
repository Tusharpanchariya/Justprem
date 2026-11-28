/**
 * Tabla Tuning Coordinator
 *
 * Links harmonium scales to Dayan pitch, preserving Bayan acoustic warmth.
 */

import {
  ChromaticScale,
  normalizeHarmoniumScale,
  getDayanPlaybackRate,
  DAYAN_SCALE_FREQUENCIES,
} from "./scale-reference";

export interface TablaTuningState {
  mode: "auto" | "manual";
  targetScale: ChromaticScale;
  harmoniumSa: ChromaticScale;
  frequency: number;
  dayanPlaybackRate: number; // Multiplier relative to C# master recording
  bayanPlaybackRate: number; // Stays 1.0 (un-shifted) to keep bass natural
  isApproximate: boolean;
}

export function computeTablaTuning(
  harmoniumSaRaw: string,
  mode: "auto" | "manual" = "auto",
  manualScaleRaw?: string
): TablaTuningState {
  const normHarmoniumSa = normalizeHarmoniumScale(harmoniumSaRaw);
  const targetScale =
    mode === "manual" && manualScaleRaw
      ? normalizeHarmoniumScale(manualScaleRaw)
      : normHarmoniumSa;

  const { frequency, multiplier } = getDayanPlaybackRate(targetScale);

  return {
    mode,
    targetScale,
    harmoniumSa: normHarmoniumSa,
    frequency,
    dayanPlaybackRate: multiplier,
    bayanPlaybackRate: 1.0, // Strictly 1.0 to preserve natural grounded acoustic bass
    isApproximate: false,
  };
}

