"use client";

import { useMemo } from "react";
import { TaalPattern, TaalVariation, MatraDefinition } from "@/lib/music/taal-library";
import styles from "@/components/course/HarmoniumScalesLibrary.module.css";
import { Sparkles } from "lucide-react";

interface TaalVisualizerProps {
  taal: TaalPattern;
  selectedVariationId?: string;
  activeMatra: number; // 1-indexed (1 to totalMatras)
  activeBol: string;
  activeSubBol?: string; // Live stroke name (e.g. "Dhā", "Ge", "Ti")
  isPlaying: boolean;
  cycleNumber: number;
}

export function TaalVisualizer({
  taal,
  selectedVariationId = "basic",
  activeMatra,
  activeBol,
  activeSubBol,
  isPlaying,
  cycleNumber,
}: TaalVisualizerProps) {
  const isSam = activeMatra === 1;

  // Active variation
  const activeVariation: TaalVariation = useMemo(() => {
    return (
      taal.variations.find((v) => v.id === selectedVariationId) ||
      taal.variations[0]
    );
  }, [selectedVariationId, taal]);

  // Group matras by vibhag division
  const vibhagGroups = useMemo(() => {
    const groups: MatraDefinition[][] = [];
    let currentVibhag: MatraDefinition[] = [];
    let currentVibhagIdx = 0;

    activeVariation.matras.forEach((m) => {
      if (m.vibhagIndex !== currentVibhagIdx) {
        if (currentVibhag.length > 0) groups.push(currentVibhag);
        currentVibhag = [];
        currentVibhagIdx = m.vibhagIndex;
      }
      currentVibhag.push(m);
    });
    if (currentVibhag.length > 0) groups.push(currentVibhag);
    return groups;
  }, [activeVariation]);

  // Cycle progress percentage
  const progressPercent = Math.round((activeMatra / taal.totalMatras) * 100);

  // Active matra definition
  const currentMatraDef =
    activeVariation.matras[Math.max(0, Math.min(taal.totalMatras - 1, activeMatra - 1))] ||
    activeVariation.matras[0];

  return (
    <div className={styles["jp-taal-vis"]} aria-label="Live Indian Classical Taal Visualizer">
      {/* Top Header */}
      <div className={styles["jp-taal-vis__top"]}>
        <div className={styles["jp-taal-vis__title-block"]}>
          <div className="flex items-center gap-2">
            <span className={styles["jp-taal-vis__taal-name"]}>
              {taal.name} ({taal.devanagari})
            </span>
            <span className={styles["jp-taal-vis__vibhag-badge"]}>
              {taal.totalMatras} Matras · {taal.vibhagStructure}
            </span>
            <span className="text-[11px] font-bold text-[#ad684d] bg-[#fbf5ee] px-2 py-0.5 rounded-full border border-[#edd7c5]">
              {activeVariation.name}
            </span>
          </div>
          <p className={styles["jp-taal-vis__desc"]}>
            {activeVariation.description || taal.description}
          </p>
        </div>

        {/* Current Bol & Live Stroke Callout */}
        <div className={styles["jp-taal-vis__hero-bol"]}>
          {isPlaying && isSam && (
            <span className={styles["jp-taal-vis__sam-pill"]}>
              <Sparkles className="w-3 h-3 text-[#ad684d] animate-pulse" />
              SAM (सम)
            </span>
          )}
          <div className="flex items-baseline gap-2">
            <strong className={styles["jp-taal-vis__bol-word"]}>
              {isPlaying ? (
                <>
                  <span>{currentMatraDef.displayBol}</span>
                  {activeSubBol && activeSubBol !== currentMatraDef.displayBol && (
                    <span className="text-[15px] font-sans font-bold text-[#365843] ml-1.5 opacity-90">
                      [{activeSubBol}]
                    </span>
                  )}
                </>
              ) : (
                activeVariation.matras[0].displayBol
              )}
            </strong>
            <span className={styles["jp-taal-vis__matra-count"]}>
              Matra {isPlaying ? activeMatra : 1} of {taal.totalMatras}
            </span>
          </div>
        </div>
      </div>

      {/* Cycle Progress Track */}
      <div
        className={styles["jp-taal-vis__progress-track"]}
        role="progressbar"
        aria-valuenow={progressPercent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={styles["jp-taal-vis__progress-fill"]}
          style={{ width: `${isPlaying ? progressPercent : 0}%` }}
        />
      </div>

      {/* Vibhag Ribbon Grid with Subdivisions */}
      <div className={styles["jp-taal-vis__ribbon"]}>
        {vibhagGroups.map((group, gIdx) => (
          <div key={`vibhag-${gIdx}`} className={styles["jp-taal-vis__vibhag-group"]}>
            <div className={styles["jp-taal-vis__vibhag-cells"]}>
              {group.map((m) => {
                const isActive = isPlaying && activeMatra === m.matra;
                const isCellSam = m.type === "sam" || m.matra === 1;
                const isKhali = m.type === "khali";
                const isTaali = m.type === "taali";

                return (
                  <div
                    key={`matra-${m.matra}`}
                    className={`
                      ${styles["jp-taal-vis__cell"]}
                      ${isActive ? styles["jp-taal-vis__cell--active"] : ""}
                      ${isCellSam ? styles["jp-taal-vis__cell--sam"] : ""}
                      ${isKhali ? styles["jp-taal-vis__cell--khali"] : ""}
                      ${isTaali ? styles["jp-taal-vis__cell--taali"] : ""}
                    `}
                    aria-current={isActive ? "step" : undefined}
                  >
                    <div className={styles["jp-taal-vis__cell-top"]}>
                      <span className={styles["jp-taal-vis__cell-num"]}>{m.matra}</span>
                      <span className={styles["jp-taal-vis__cell-marker"]}>
                        {m.marker || (isCellSam ? "X" : "")}
                      </span>
                    </div>
                    <strong className={styles["jp-taal-vis__cell-bol"]}>
                      {m.displayBol}
                    </strong>
                  </div>
                );
              })}
            </div>
            {gIdx < vibhagGroups.length - 1 && (
              <span className={styles["jp-taal-vis__divider"]} aria-hidden="true">
                |
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Bottom Legend */}
      <div className={styles["jp-taal-vis__legend"]}>
        <div className={styles["jp-taal-vis__legend-item"]}>
          <span className={`${styles["jp-taal-vis__legend-dot"]} ${styles["jp-taal-vis__legend-dot--sam"]}`} />
          <span>Sam (X) · Primary Climax</span>
        </div>
        <div className={styles["jp-taal-vis__legend-item"]}>
          <span className={`${styles["jp-taal-vis__legend-dot"]} ${styles["jp-taal-vis__legend-dot--taali"]}`} />
          <span>Taali (2, 3, 4) · Hand Clap</span>
        </div>
        <div className={styles["jp-taal-vis__legend-item"]}>
          <span className={`${styles["jp-taal-vis__legend-dot"]} ${styles["jp-taal-vis__legend-dot--khali"]}`} />
          <span>Khali (0) · Open Wave</span>
        </div>
        {isPlaying && (
          <div className="ml-auto text-[11px] font-semibold text-[#ad684d]">
            Cycle #{cycleNumber}
          </div>
        )}
      </div>
    </div>
  );
}
