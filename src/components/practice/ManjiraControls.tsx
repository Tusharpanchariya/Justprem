"use client";

import { ManjiraPlayerConfig, ManjiraAccentMode, ManjiraSoundType } from "@/lib/music/manjira-player";
import styles from "@/components/course/HarmoniumScalesLibrary.module.css";
import { Bell, Volume2 } from "lucide-react";

interface ManjiraControlsProps {
  config: ManjiraPlayerConfig;
  onChange: (partial: Partial<ManjiraPlayerConfig>) => void;
}

export function ManjiraControls({ config, onChange }: ManjiraControlsProps) {
  return (
    <div className="space-y-3">
      {/* Header with Title and Type */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#1b3023] uppercase tracking-wider flex items-center gap-1.5">
          <Bell className="w-3.5 h-3.5 text-[#ad684d]" />
          Manjira Accompaniment
        </span>
        <span className="text-[11px] font-semibold text-[#567262]">
          {config.soundType === "bright" ? "Kansya (Bronze Chime)" : "Peetal (Warm Brass)"}
        </span>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-[10px] uppercase font-bold text-[#71786c] block mb-1">
            Accent Mode:
          </label>
          <select
            value={config.accentMode}
            onChange={(e) => onChange({ accentMode: e.target.value as ManjiraAccentMode })}
            className={styles["jp-select-styled"]}
            style={{ padding: "6px 8px", fontSize: "12px" }}
            aria-label="Manjira Accent Mode"
          >
            <option value="sam">Sam Accent (Matra 1)</option>
            <option value="beat">Beat Accents (Claps)</option>
            <option value="subdivision">Subdivision (Beat + &amp;)</option>
            <option value="cycle">Cycle Accent (Every Cycle)</option>
          </select>
        </div>

        <div>
          <label className="text-[10px] uppercase font-bold text-[#71786c] block mb-1">
            Cymbal Sound:
          </label>
          <select
            value={config.soundType}
            onChange={(e) => onChange({ soundType: e.target.value as ManjiraSoundType })}
            className={styles["jp-select-styled"]}
            style={{ padding: "6px 8px", fontSize: "12px" }}
            aria-label="Manjira Sound Variation"
          >
            <option value="bright">Kansya (Bright Bell)</option>
            <option value="soft">Peetal (Soft Brass)</option>
          </select>
        </div>
      </div>

      {/* Volume Slider */}
      {config.enabled && (
        <div className="pt-1">
          <div className="flex justify-between text-xs text-[#555d51] mb-1">
            <span className="flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-[#ad684d]" />
              Manjira Volume
            </span>
            <strong>{config.volume}%</strong>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={config.volume}
            onChange={(e) => onChange({ volume: Number(e.target.value) })}
            className={styles["jp-styled-slider"]}
            aria-label="Manjira volume"
          />
        </div>
      )}
    </div>
  );
}

