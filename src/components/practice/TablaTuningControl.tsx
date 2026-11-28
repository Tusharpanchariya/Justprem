"use client";

import { TablaTuningState } from "@/lib/music/tabla-tuning";
import { CHROMATIC_SCALES, ChromaticScale } from "@/lib/music/scale-reference";
import styles from "@/components/course/HarmoniumScalesLibrary.module.css";
import { Disc3, RotateCcw } from "lucide-react";

interface TablaTuningControlProps {
  tuningState: TablaTuningState;
  onSelectManual: (note: ChromaticScale) => void;
  onResetAuto: () => void;
}

export function TablaTuningControl({
  tuningState,
  onSelectManual,
  onResetAuto,
}: TablaTuningControlProps) {
  const isAuto = tuningState.mode === "auto";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#1b3023] uppercase tracking-wider flex items-center gap-1.5">
          <Disc3 className="w-3.5 h-3.5 text-[#ad684d]" />
          Dayan Pitch Tuning (12 Scales)
        </span>
        {!isAuto && (
          <button
            type="button"
            onClick={onResetAuto}
            className="text-[11px] text-[#ad684d] font-semibold flex items-center gap-1 hover:underline"
          >
            <RotateCcw className="w-3 h-3" />
            Reset to Auto ({tuningState.harmoniumSa})
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <select
          value={isAuto ? "auto" : tuningState.targetScale}
          onChange={(e) => {
            const val = e.target.value;
            if (val === "auto") {
              onResetAuto();
            } else {
              onSelectManual(val as ChromaticScale);
            }
          }}
          className={styles["jp-select-styled"]}
          style={{ padding: "7px 10px", fontSize: "12px" }}
          aria-label="Dayan scale tuning mode"
        >
          <option value="auto">
            Auto: Synced with Harmonium Sa ({tuningState.harmoniumSa}) · {tuningState.frequency} Hz
          </option>
          {CHROMATIC_SCALES.map((scale) => (
            <option key={scale} value={scale}>
              Manual: Dayan tuned to {scale}
            </option>
          ))}
        </select>
      </div>

      <p className="text-[11px] text-[#6d7568] leading-tight">
        {isAuto ? (
          <>
            Dayan is automatically tuned to <strong>{tuningState.harmoniumSa}</strong> ({tuningState.frequency} Hz).
            Bayan bass remains grounded and natural.
          </>
        ) : (
          <>
            Manual override active: Dayan tuned to <strong>{tuningState.targetScale}</strong> ({tuningState.frequency} Hz).
          </>
        )}
      </p>
    </div>
  );
}

