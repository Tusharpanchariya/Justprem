"use client";

import styles from "@/components/course/HarmoniumScalesLibrary.module.css";
import { Timer, Disc3, Volume2 } from "lucide-react";

interface TablaControlsProps {
  tempo: number;
  onTempoChange: (newTempo: number) => void;
  tablaEnabled: boolean;
  onToggleTabla: () => void;
  tablaVolume: number;
  onTablaVolumeChange: (vol: number) => void;
  isBeatActive: boolean;
}

export function TablaControls({
  tempo,
  onTempoChange,
  tablaEnabled,
  onToggleTabla,
  tablaVolume,
  onTablaVolumeChange,
  isBeatActive,
}: TablaControlsProps) {
  return (
    <div className="space-y-3">
      {/* Tempo Header & Slider */}
      <div className={styles["jp-tanpura-control-row"]}>
        <div className="flex items-center justify-between">
          <label className={styles["jp-tanpura-field-label"]}>
            <span className="flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-[#567262]" />
              Tempo &amp; Laya
            </span>
            <strong>
              {tempo} BPM ·{" "}
              {tempo <= 60 ? "Vilambit (Slow)" : tempo <= 95 ? "Madhya (Medium)" : "Drut (Fast)"}
            </strong>
          </label>
          <div
            className={`${styles["jp-beat-flasher"]} ${isBeatActive ? styles["jp-beat-flasher--active"] : ""}`}
            title="Beat tempo indicator"
          >
            <span className={styles["jp-beat-flasher-dot"]} />
          </div>
        </div>

        <input
          type="range"
          min="40"
          max="180"
          step="1"
          value={tempo}
          onChange={(e) => onTempoChange(Number(e.target.value))}
          className={styles["jp-styled-slider"]}
          aria-label="Rhythm tempo BPM"
        />
      </div>

      {/* Laya Presets */}
      <div className={styles["jp-tempo-preset-row"]}>
        <button
          type="button"
          className={`${styles["jp-preset-btn"]} ${tempo === 52 ? styles["jp-preset-btn--active"] : ""}`}
          onClick={() => onTempoChange(52)}
        >
          Vilambit · 52
        </button>
        <button
          type="button"
          className={`${styles["jp-preset-btn"]} ${tempo === 80 ? styles["jp-preset-btn--active"] : ""}`}
          onClick={() => onTempoChange(80)}
        >
          Madhya · 80
        </button>
        <button
          type="button"
          className={`${styles["jp-preset-btn"]} ${tempo === 116 ? styles["jp-preset-btn--active"] : ""}`}
          onClick={() => onTempoChange(116)}
        >
          Drut · 116
        </button>
      </div>

      {/* Tabla Volume Slider */}
      {tablaEnabled && (
        <div className="pt-2">
          <div className="flex justify-between text-xs text-[#555d51] mb-1">
            <span className="flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-[#ad684d]" />
              Tabla Volume
            </span>
            <strong>{tablaVolume}%</strong>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={tablaVolume}
            onChange={(e) => onTablaVolumeChange(Number(e.target.value))}
            className={styles["jp-styled-slider"]}
            aria-label="Tabla volume"
          />
        </div>
      )}
    </div>
  );
}

