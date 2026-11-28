"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./HarmoniumScalesLibrary.module.css";
import {
  Play,
  Square,
  Volume2,
  RotateCcw,
  Timer,
  Radio,
  Music,
  Sparkles,
  Sliders,
  ChevronDown,
  ChevronUp,
  Bell,
  Disc3,
} from "lucide-react";

import { MasterAudioEngine } from "@/lib/music/audio-engine";
import { TAAL_CATALOG, TaalPattern, TaalVariation } from "@/lib/music/taal-library";
import {
  ChromaticScale,
  normalizeHarmoniumScale,
} from "@/lib/music/scale-reference";
import { computeTablaTuning, TablaTuningState } from "@/lib/music/tabla-tuning";
import { ManjiraAccentMode, ManjiraSoundType } from "@/lib/music/manjira-player";

import { TablaSelector } from "@/components/practice/TablaSelector";
import { TablaControls } from "@/components/practice/TablaControls";
import { TaalVisualizer } from "@/components/practice/TaalVisualizer";
import { ManjiraControls } from "@/components/practice/ManjiraControls";
import { TablaTuningControl } from "@/components/practice/TablaTuningControl";

const TANPURA_URL = "/sounds/course/recorded-tanpura/course-tanpura-c.mp3";
const SA_NOTES = ["A", "A#", "B", "C", "C#", "D"] as const;
type SaNote = (typeof SA_NOTES)[number];
const SEMITONES_FROM_C: Record<SaNote, number> = { A: -3, "A#": -2, B: -1, C: 0, "C#": 1, D: 2 };

function playbackRateForSa(note: SaNote) {
  return 2 ** (SEMITONES_FROM_C[note] / 12);
}

function volumeFromSlider(value: number) {
  return value / 100;
}

interface TanpuraMetronomeProps {
  harmoniumRoot?: string; // e.g. "C", "C♯", "D", etc. from the harmonium scale library
}

export function TanpuraMetronome({ harmoniumRoot = "C" }: TanpuraMetronomeProps) {
  // Tanpura State (100% preserved)
  const [sa, setSa] = useState<SaNote>("C");
  const [volume, setVolume] = useState(65);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [tanpuraPlaying, setTanpuraPlaying] = useState(false);
  const [loading, setLoading] = useState(false);

  // Master Rhythm & Accompaniment State
  const [tempo, setTempo] = useState(80);
  const [rhythmPlaying, setRhythmPlaying] = useState(false);
  const [isBeatActive, setIsBeatActive] = useState(false);
  const [status, setStatus] = useState("Tanpura drone & rhythm companion ready. Select Sa or start accompaniment.");

  // Taal & Sound Layers
  const [selectedTaalId, setSelectedTaalId] = useState<string>("keherwa");
  const [selectedVariationId, setSelectedVariationId] = useState<string>("basic");
  const [metronomeSoundEnabled, setMetronomeSoundEnabled] = useState(false);
  const [tablaEnabled, setTablaEnabled] = useState(true);
  const [manjiraEnabled, setManjiraEnabled] = useState(false);

  // Volumes
  const [metronomeVolume, setMetronomeVolume] = useState(65);
  const [tablaVolume, setTablaVolume] = useState(85);
  const [manjiraVolume, setManjiraVolume] = useState(70);

  // Tabla Tuning
  const [tablaTuningMode, setTablaTuningMode] = useState<"auto" | "manual">("auto");
  const [manualTuningNote, setManualTuningNote] = useState<ChromaticScale>("C");
  const [tuningDisplay, setTuningDisplay] = useState<TablaTuningState | null>(null);

  // Manjira Settings
  const [manjiraAccentMode, setManjiraAccentMode] = useState<ManjiraAccentMode>("sam");
  const [manjiraSoundType, setManjiraSoundType] = useState<ManjiraSoundType>("bright");

  // Visualizer Live State
  const [activeMatra, setActiveMatra] = useState(1);
  const [activeBol, setActiveBol] = useState("Dhā-Ge");
  const [activeSubBol, setActiveSubBol] = useState<string>("");
  const [cycleNumber, setCycleNumber] = useState(1);

  // Expandable settings drawer
  const [showSettings, setShowSettings] = useState(false);

  // Refs
  const playerRef = useRef<HTMLAudioElement | null>(null);
  const masterEngineRef = useRef<MasterAudioEngine | null>(null);
  const beatFlashTimerRef = useRef<number | null>(null);

  const activeTaal: TaalPattern = useMemo(
    () => TAAL_CATALOG[selectedTaalId] || TAAL_CATALOG.keherwa,
    [selectedTaalId]
  );

  const triggerBeatVisual = useCallback(() => {
    setIsBeatActive(true);
    if (beatFlashTimerRef.current !== null) {
      window.clearTimeout(beatFlashTimerRef.current);
    }
    beatFlashTimerRef.current = window.setTimeout(() => {
      setIsBeatActive(false);
    }, 110);
  }, []);

  // Initialize or update Master Audio Engine
  useEffect(() => {
    if (!masterEngineRef.current) {
      masterEngineRef.current = new MasterAudioEngine({
        bpm: tempo,
        taalId: selectedTaalId,
        variationId: selectedVariationId,
        harmoniumSa: harmoniumRoot,
        metronomeEnabled: metronomeSoundEnabled,
        metronomeVolume,
        tablaEnabled,
        tablaVolume,
        manjiraEnabled,
        manjiraVolume,
        manjiraAccentMode,
        manjiraSoundType,
        tablaTuningMode,
        manualTuningNote,
      });

      masterEngineRef.current.setVisualBeatHandler((ev) => {
        setActiveMatra(ev.matra);
        setActiveBol(ev.bol);
        setActiveSubBol(ev.subBol || "");
        setCycleNumber(ev.cycle);
        triggerBeatVisual();
      });

      setTuningDisplay(masterEngineRef.current.getTuningState());
    } else {
      masterEngineRef.current.setBpm(tempo);
      masterEngineRef.current.setTaal(selectedTaalId);
      masterEngineRef.current.setVariation(selectedVariationId);
      masterEngineRef.current.setHarmoniumScale(harmoniumRoot);
      if (tablaTuningMode === "manual") {
        masterEngineRef.current.setManualTuning(manualTuningNote);
      } else {
        masterEngineRef.current.resetTuningToAuto();
      }
      masterEngineRef.current.setMetronomeEnabled(metronomeSoundEnabled);
      masterEngineRef.current.setMetronomeVolume(metronomeVolume);
      masterEngineRef.current.setTablaEnabled(tablaEnabled);
      masterEngineRef.current.setTablaVolume(tablaVolume);
      masterEngineRef.current.setManjiraConfig({
        enabled: manjiraEnabled,
        accentMode: manjiraAccentMode,
        soundType: manjiraSoundType,
        volume: manjiraVolume,
      });
      setTuningDisplay(masterEngineRef.current.getTuningState());
    }
  }, [
    tempo,
    selectedTaalId,
    selectedVariationId,
    harmoniumRoot,
    tablaTuningMode,
    manualTuningNote,
    metronomeSoundEnabled,
    metronomeVolume,
    tablaEnabled,
    tablaVolume,
    manjiraEnabled,
    manjiraAccentMode,
    manjiraSoundType,
    manjiraVolume,
    triggerBeatVisual,
  ]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (beatFlashTimerRef.current !== null) window.clearTimeout(beatFlashTimerRef.current);
      if (playerRef.current) {
        playerRef.current.pause();
        playerRef.current.src = "";
      }
      if (masterEngineRef.current) {
        masterEngineRef.current.dispose();
        masterEngineRef.current = null;
      }
    };
  }, []);

  // Tanpura Actions (100% preserved)
  const stopTanpura = useCallback(() => {
    const player = playerRef.current;
    if (player) {
      player.pause();
      player.currentTime = 0;
    }
    setTanpuraPlaying(false);
    setStatus("Tanpura drone stopped. Ready whenever you wish to resume.");
  }, []);

  const toggleTanpura = useCallback(async () => {
    if (tanpuraPlaying) {
      stopTanpura();
      return;
    }
    setLoading(true);
    try {
      const player = playerRef.current;
      if (player) {
        player.loop = loopEnabled;
        player.volume = volumeFromSlider(volume);
        player.playbackRate = playbackRateForSa(sa);
        await player.play();
      } else {
        const newPlayer = new Audio(TANPURA_URL);
        newPlayer.preload = "none";
        newPlayer.loop = loopEnabled;
        newPlayer.volume = volumeFromSlider(volume);
        newPlayer.playbackRate = playbackRateForSa(sa);
        newPlayer.preservesPitch = false;
        newPlayer.addEventListener("ended", () => {
          setTanpuraPlaying(false);
          setStatus("Tanpura playback finished.");
        });
        playerRef.current = newPlayer;
        await newPlayer.play();
      }
      setTanpuraPlaying(true);
      setStatus(
        `Tanpura drone active on Sa (${sa}) · ${volume}% volume${loopEnabled ? " · Continuous loop active" : ""}.`
      );
    } catch {
      setStatus("Tanpura audio could not start. Please check your connection and tap play again.");
    } finally {
      setLoading(false);
    }
  }, [loopEnabled, sa, stopTanpura, tanpuraPlaying, volume]);

  useEffect(() => {
    if (playerRef.current) playerRef.current.volume = volumeFromSlider(volume);
  }, [volume]);

  useEffect(() => {
    if (!playerRef.current) return;
    playerRef.current.loop = loopEnabled;
    playerRef.current.playbackRate = playbackRateForSa(sa);
    if (!playerRef.current.paused) {
      setStatus(`Tanpura pitch updated to Sa (${sa})${loopEnabled ? " · Looping" : ""}.`);
    }
  }, [loopEnabled, sa]);

  // Master Rhythm Actions
  const toggleRhythm = useCallback(async () => {
    if (!masterEngineRef.current) return;

    if (rhythmPlaying) {
      masterEngineRef.current.stop();
      setRhythmPlaying(false);
      setIsBeatActive(false);
      setActiveMatra(1);
      const firstMatra = activeTaal.variations[0]?.matras[0];
      setActiveBol(firstMatra?.displayBol || "Dhā");
      setActiveSubBol("");
      setStatus("Rhythm & accompaniment stopped.");
    } else {
      try {
        await masterEngineRef.current.start();
        setRhythmPlaying(true);
        const layers = [
          metronomeSoundEnabled ? "Metronome" : null,
          tablaEnabled ? `Tabla (${activeTaal.name})` : null,
          manjiraEnabled ? "Manjira" : null,
        ]
          .filter(Boolean)
          .join(" + ");
        setStatus(`Rhythm playing at ${tempo} BPM · ${layers || "Visual only"}.`);
      } catch {
        setStatus("Unable to start audio context. Please tap Start Rhythm again.");
      }
    }
  }, [activeTaal, manjiraEnabled, metronomeSoundEnabled, rhythmPlaying, tablaEnabled, tempo]);

  const handleTaalChange = useCallback(
    (taalId: string) => {
      setSelectedTaalId(taalId);
      setSelectedVariationId("basic");
      if (masterEngineRef.current) {
        masterEngineRef.current.setTaal(taalId);
      }
      setActiveMatra(1);
      const newTaal = TAAL_CATALOG[taalId] || TAAL_CATALOG.keherwa;
      const firstBol = newTaal.variations[0]?.matras[0]?.displayBol || "Dhā";
      setActiveBol(firstBol);
      setActiveSubBol("");
      setStatus(`Taal switched to ${newTaal.name} (${newTaal.vibhagStructure}) · ${newTaal.totalMatras} Matras.`);
    },
    []
  );

  const handleVariationChange = useCallback(
    (varId: string) => {
      setSelectedVariationId(varId);
      if (masterEngineRef.current) {
        masterEngineRef.current.setVariation(varId);
      }
      const activeVar = activeTaal.variations.find((v) => v.id === varId);
      if (activeVar) {
        setStatus(`Theka style switched to ${activeVar.name} (${activeVar.tag}).`);
      }
    },
    [activeTaal]
  );

  const currentTuning: TablaTuningState =
    tuningDisplay ||
    computeTablaTuning(
      normalizeHarmoniumScale(harmoniumRoot),
      tablaTuningMode,
      manualTuningNote
    );

  return (
    <section className={styles["jp-tanpura-section"]} aria-label="Tanpura Drone and Tabla Rhythm Accompaniment">
      {/* Section Header */}
      <div className={styles["jp-tanpura-header"]}>
        <div>
          <div className={styles["jp-tanpura-eyebrow-row"]}>
            <span className={styles["jp-scales__eyebrow"]}>A STEADY CENTRE · लय & तानपूरा</span>
            <span className={styles["jp-tanpura-badge"]}>
              <Radio className="w-3 h-3 text-[#ad684d]" />
              Authentic C-Tuned Acoustic Tanpura
            </span>
          </div>
          <h3>Tanpura Drone &amp; Tabla Rhythm Companion</h3>
          <p>
            Immerse in a sacred musical atmosphere. Resonate with the authentic acoustic tanpura drone,
            play along with classical Tabla thekas, and explore steady rhythm with synchronized Manjira and metronome cues.
          </p>
        </div>
      </div>

      {/* Main Dual Cards Grid */}
      <div className={styles["jp-tanpura-dual-grid"]}>
        {/* Card 1: Tanpura Drone (100% preserved) */}
        <div className={`${styles["jp-tanpura-card"]} ${tanpuraPlaying ? styles["jp-tanpura-card--active"] : ""}`}>
          <div className={styles["jp-tanpura-card-top"]}>
            <div className={styles["jp-tanpura-card-title"]}>
              <span className={styles["jp-tanpura-card-icon"]}>
                <Music className="w-4 h-4 text-[#ad684d]" />
              </span>
              <div>
                <h4>Acoustic Tanpura Drone</h4>
                <p>Select your root pitch (Sa) to resonate in harmony</p>
              </div>
            </div>
            {tanpuraPlaying && (
              <span className={styles["jp-active-pill"]}>
                <span className={styles["jp-pulse-dot"]} />
                Drone Active
              </span>
            )}
          </div>

          {/* Sa Pitch Selection Pills */}
          <div className={styles["jp-tanpura-sa-wrapper"]}>
            <label className={styles["jp-tanpura-field-label"]}>
              <span>Tanpura Sa Pitch:</span>
              <strong>{sa}</strong>
            </label>
            <div className={styles["jp-tanpura-sa-pills"]}>
              {SA_NOTES.map((note) => (
                <button
                  key={note}
                  type="button"
                  aria-pressed={sa === note}
                  onClick={() => setSa(note)}
                  className={`${styles["jp-tanpura-sa-btn"]} ${sa === note ? styles["jp-tanpura-sa-btn--active"] : ""}`}
                >
                  {note}
                </button>
              ))}
            </div>
          </div>

          {/* Volume Control */}
          <div className={styles["jp-tanpura-control-row"]}>
            <label className={styles["jp-tanpura-field-label"]}>
              <span className="flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#567262]" />
                Tanpura Volume
              </span>
              <strong>{volume}%</strong>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className={styles["jp-styled-slider"]}
              aria-label="Tanpura volume"
            />
          </div>

          {/* Loop Toggle */}
          <label className={styles["jp-tanpura-toggle"]}>
            <input
              type="checkbox"
              checked={loopEnabled}
              onChange={(e) => setLoopEnabled(e.target.checked)}
            />
            <span className="flex items-center gap-1.5">
              <RotateCcw className="w-3 h-3 text-[#567262]" />
              Continuous seamless loop (recommended for meditation)
            </span>
          </label>

          {/* Large Start/Stop Button */}
          <div className={styles["jp-tanpura-action-slot"]}>
            {tanpuraPlaying ? (
              <button
                type="button"
                onClick={() => void toggleTanpura()}
                disabled={loading}
                className={`${styles["jp-tanpura-primary-btn"]} ${styles["jp-tanpura-primary-btn--stop"]}`}
              >
                <span className={styles["jp-btn-icon-box"]}>
                  <Square className="w-4 h-4 fill-current" />
                </span>
                <div className={styles["jp-btn-labels"]}>
                  <strong>Stop Tanpura Drone</strong>
                  <small>Sounding Sa ({sa}) · Click to silence</small>
                </div>
                <span className={styles["jp-live-badge-glow"]} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void toggleTanpura()}
                disabled={loading}
                className={`${styles["jp-tanpura-primary-btn"]} ${styles["jp-tanpura-primary-btn--play"]}`}
              >
                <span className={styles["jp-btn-icon-box"]}>
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
                <div className={styles["jp-btn-labels"]}>
                  <strong>{loading ? "Loading Drone…" : "Start Tanpura Drone"}</strong>
                  <small>Resonates authentic strings tuned to Sa ({sa})</small>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Rhythm, Tabla & Metronome Companion */}
        <div className={`${styles["jp-tanpura-card"]} ${rhythmPlaying ? styles["jp-tanpura-card--active"] : ""}`}>
          <div className={styles["jp-tanpura-card-top"]}>
            <div className={styles["jp-tanpura-card-title"]}>
              <span className={styles["jp-tanpura-card-icon"]}>
                <Timer className="w-4 h-4 text-[#567262]" />
              </span>
              <div>
                <h4>Tabla &amp; Rhythm Companion</h4>
                <p>Authentic Indian Thekas &amp; synchronized timing</p>
              </div>
            </div>
            {rhythmPlaying && (
              <span className={`${styles["jp-active-pill"]} ${styles["jp-active-pill--metronome"]}`}>
                <span className={`${styles["jp-pulse-dot"]} ${isBeatActive ? styles["jp-pulse-dot--flash"] : ""}`} />
                {tempo} BPM · {activeTaal.name}
              </span>
            )}
          </div>

          {/* Sound Layer Toggles */}
          <div className={styles["jp-rhythm-layers-row"]} role="group" aria-label="Rhythm Sound Layers">
            <button
              type="button"
              className={`${styles["jp-layer-chip"]} ${tablaEnabled ? styles["jp-layer-chip--active"] : ""}`}
              onClick={() => setTablaEnabled(!tablaEnabled)}
              aria-pressed={tablaEnabled}
            >
              <Disc3 className="w-3.5 h-3.5" />
              <span>Tabla {tablaEnabled ? "ON" : "OFF"}</span>
            </button>
            <button
              type="button"
              className={`${styles["jp-layer-chip"]} ${metronomeSoundEnabled ? styles["jp-layer-chip--active-green"] : ""}`}
              onClick={() => setMetronomeSoundEnabled(!metronomeSoundEnabled)}
              aria-pressed={metronomeSoundEnabled}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>Click {metronomeSoundEnabled ? "ON" : "OFF"}</span>
            </button>
            <button
              type="button"
              className={`${styles["jp-layer-chip"]} ${manjiraEnabled ? styles["jp-layer-chip--active"] : ""}`}
              onClick={() => setManjiraEnabled(!manjiraEnabled)}
              aria-pressed={manjiraEnabled}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Manjira {manjiraEnabled ? "ON" : "OFF"}</span>
            </button>
          </div>

          {/* Modular Tabla Selector with Musical Variations */}
          <TablaSelector
            selectedTaalId={selectedTaalId}
            onSelectTaal={handleTaalChange}
            selectedVariationId={selectedVariationId}
            onSelectVariation={handleVariationChange}
          />

          {/* Modular Tabla Controls (Tempo slider & Laya Presets) */}
          <TablaControls
            tempo={tempo}
            onTempoChange={setTempo}
            tablaEnabled={tablaEnabled}
            onToggleTabla={() => setTablaEnabled(!tablaEnabled)}
            tablaVolume={tablaVolume}
            onTablaVolumeChange={setTablaVolume}
            isBeatActive={isBeatActive}
          />

          {/* Modular Live Taal Visualizer with Subdivisions */}
          <TaalVisualizer
            taal={activeTaal}
            selectedVariationId={selectedVariationId}
            activeMatra={activeMatra}
            activeBol={activeBol}
            activeSubBol={activeSubBol}
            isPlaying={rhythmPlaying}
            cycleNumber={cycleNumber}
          />

          {/* Expandable Settings Drawer Toggle */}
          <button
            type="button"
            className={styles["jp-accordion-toggle"]}
            onClick={() => setShowSettings(!showSettings)}
            aria-expanded={showSettings}
          >
            <span className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-[#567262]" />
              Accompaniment, Tuning &amp; Manjira Settings
            </span>
            {showSettings ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {/* Expandable Settings Drawer Content */}
          {showSettings && (
            <div className={styles["jp-accordion-drawer"]}>
              <div className={styles["jp-setting-subgrid"]}>
                {/* 1. Tabla Dayan Tuning */}
                <TablaTuningControl
                  tuningState={currentTuning}
                  onSelectManual={(scale) => {
                    setTablaTuningMode("manual");
                    setManualTuningNote(scale);
                  }}
                  onResetAuto={() => {
                    setTablaTuningMode("auto");
                  }}
                />

                {/* 2. Manjira Accents & Variations */}
                <ManjiraControls
                  config={{
                    enabled: manjiraEnabled,
                    accentMode: manjiraAccentMode,
                    soundType: manjiraSoundType,
                    volume: manjiraVolume,
                    cycleInterval: 1,
                  }}
                  onChange={(partial) => {
                    if (partial.accentMode) setManjiraAccentMode(partial.accentMode);
                    if (partial.soundType) setManjiraSoundType(partial.soundType);
                    if (partial.volume !== undefined) setManjiraVolume(partial.volume);
                  }}
                />
              </div>

              {/* Metronome Click Volume */}
              <div className="pt-2 border-t border-[#ece5d7]">
                <div className="flex justify-between text-xs text-[#555d51] mb-1">
                  <span>Metronome Click Volume</span>
                  <strong>{metronomeVolume}%</strong>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={metronomeVolume}
                  onChange={(e) => setMetronomeVolume(Number(e.target.value))}
                  className={styles["jp-styled-slider"]}
                  aria-label="Metronome volume"
                />
              </div>
            </div>
          )}

          {/* Large Start/Stop Button */}
          <div className={styles["jp-tanpura-action-slot"]} style={{ marginTop: "auto", paddingTop: "14px" }}>
            {rhythmPlaying ? (
              <button
                type="button"
                onClick={() => void toggleRhythm()}
                className={`${styles["jp-tanpura-primary-btn"]} ${styles["jp-tanpura-primary-btn--stop"]}`}
              >
                <span className={styles["jp-btn-icon-box"]}>
                  <Square className="w-4 h-4 fill-current" />
                </span>
                <div className={styles["jp-btn-labels"]}>
                  <strong>Stop Rhythm &amp; Accompaniment</strong>
                  <small>
                    Currently playing {activeTaal.name} at {tempo} BPM · Click to silence
                  </small>
                </div>
                <span className={styles["jp-live-badge-glow"]} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void toggleRhythm()}
                className={`${styles["jp-tanpura-primary-btn"]} ${styles["jp-tanpura-primary-btn--metro"]}`}
              >
                <span className={styles["jp-btn-icon-box"]}>
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </span>
                <div className={styles["jp-btn-labels"]}>
                  <strong>
                    Start Rhythm ({tempo} BPM · {activeTaal.name})
                  </strong>
                  <small>Begins continuous Indian Tabla theka, Manjira &amp; Metronome accompaniment</small>
                </div>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Status Card */}
      <div className={styles["jp-tanpura-status-bar"]}>
        <Sparkles className="w-4 h-4 text-[#ad684d] shrink-0" />
        <span className="text-xs leading-relaxed">{status}</span>
      </div>

      {/* Explanatory Footnote */}
      <p className={styles["jp-scales__disclaimer"]}>
        The supplied C-tuned tanpura recording streams directly from the JustPrem sound library and is pitch-shifted
        for the selected Sa. Tabla bols and Manjira chimes are synchronized via high-precision Web Audio clock
        with the Dayan tuned to your active harmonium scale.
      </p>
    </section>
  );
}
