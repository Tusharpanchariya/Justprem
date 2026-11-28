"use client";

import { TAAL_ITEMS, TaalPattern, TaalVariation } from "@/lib/music/taal-library";
import styles from "@/components/course/HarmoniumScalesLibrary.module.css";
import { Disc3, Sparkles } from "lucide-react";

interface TablaSelectorProps {
  selectedTaalId: string;
  onSelectTaal: (taalId: string) => void;
  selectedVariationId?: string;
  onSelectVariation?: (variationId: string) => void;
  disabled?: boolean;
}

export function TablaSelector({
  selectedTaalId,
  onSelectTaal,
  selectedVariationId = "basic",
  onSelectVariation,
  disabled = false,
}: TablaSelectorProps) {
  const currentTaal: TaalPattern =
    TAAL_ITEMS.find((t) => t.id === selectedTaalId) || TAAL_ITEMS[0];

  const currentVariation: TaalVariation =
    currentTaal.variations.find((v) => v.id === selectedVariationId) ||
    currentTaal.variations[0];

  return (
    <div className="space-y-3">
      {/* Taal Selection Header & Pills */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className={styles["jp-tanpura-field-label"]}>
            <span className="flex items-center gap-1.5">
              <Disc3 className="w-3.5 h-3.5 text-[#ad684d]" />
              Select Taal:
            </span>
            <strong>
              {currentTaal.name} ({currentTaal.vibhagStructure})
            </strong>
          </label>
          <span className="text-[11px] font-semibold text-[#567262]">
            {currentTaal.totalMatras} Matras
          </span>
        </div>

        <div className={styles["jp-taal-pills-row"]}>
          {TAAL_ITEMS.map((taal) => {
            const isActive = selectedTaalId === taal.id;
            return (
              <button
                key={taal.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectTaal(taal.id)}
                aria-pressed={isActive}
                className={`${styles["jp-taal-pill"]} ${isActive ? styles["jp-taal-pill--active"] : ""}`}
              >
                <span>{taal.name}</span>
                <small className="opacity-75 ml-1">({taal.totalMatras})</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* Musical Theka Variation Selector (If multiple variations exist) */}
      {currentTaal.variations.length > 1 && onSelectVariation && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-[#1b3023] uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#ad684d]" />
              Theka Style / Variation:
            </span>
            <span className="text-[11px] text-[#ad684d] font-semibold">
              {currentVariation.tag}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {currentTaal.variations.map((v) => {
              const isVarActive = currentVariation.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectVariation(v.id)}
                  aria-pressed={isVarActive}
                  className={`text-[11px] px-2.5 py-1 rounded-md font-semibold border transition-all ${
                    isVarActive
                      ? "bg-[#ad684d] text-white border-[#ad684d] shadow-sm"
                      : "bg-[#fbf9f4] text-[#4a5448] border-[#dfd7c8] hover:bg-[#f3ede1]"
                  }`}
                  title={v.description}
                >
                  {v.name}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#71786c] mt-1 italic">
            {currentVariation.description}
          </p>
        </div>
      )}
    </div>
  );
}
