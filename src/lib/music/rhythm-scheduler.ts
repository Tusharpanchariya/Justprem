/**
 * Master Rhythm Scheduler - Authentic Indian Classical Theka & Subdivision Engine
 *
 * Coordinates sample-accurate Web Audio clock scheduling for:
 * - Continuous Tabla Thekas with half-matra and quarter-matra subdivisions
 * - Single-voice monophony per drum plane (zero echo, zero overlapping decay soup)
 * - Dynamic theka variations (Classical Theka, Bhajani Kirtan, Laya Prakar, Drut Flow)
 * - Optional Metronome Click cues (cleanly separated from acoustic tabla)
 * - Manjira accents
 * - Real-time UI Visualizer synchronization
 */

import { TAAL_CATALOG, TaalPattern, MatraDefinition, TaalVariation } from "./taal-library";
import { TablaPlayer } from "./tabla-player";
import { ManjiraPlayer, ManjiraPlayerConfig } from "./manjira-player";
import { TablaTuningState } from "./tabla-tuning";

export interface MasterRhythmConfig {
  bpm: number;
  taalId: string;
  variationId?: string; // "basic" | "bhajani" | "prakar" | "drut"
  metronomeEnabled: boolean;
  metronomeVolume: number; // 0 to 100
  tablaEnabled: boolean;
  tablaVolume: number; // 0 to 100
  manjiraConfig: ManjiraPlayerConfig;
  tuningState: TablaTuningState;
}

export interface VisualBeatPayload {
  matra: number;
  totalMatras: number;
  bol: string; // Composite bol name (e.g. "Dhā-Ge", "Tirakita")
  subBol?: string; // Live stroke name (e.g. "Dhā", "Ge", "Ti", "Ka")
  isSam: boolean;
  marker: string;
  cycle: number;
  taalId: string;
  variationId: string;
  isSubdivision?: boolean;
}

export type VisualBeatHandler = (event: VisualBeatPayload) => void;

export class RhythmScheduler {
  private context: AudioContext;
  private tablaPlayer: TablaPlayer;
  private manjiraPlayer: ManjiraPlayer;
  private metronomeGain: GainNode;

  private isRunning = false;
  private timerId: number | null = null;
  private nextBeatTime = 0;
  private currentMatraIdx = 0; // 0-indexed
  private currentCycle = 1;

  private config: MasterRhythmConfig;
  private onVisualBeat: VisualBeatHandler | null = null;

  constructor(
    context: AudioContext,
    tablaPlayer: TablaPlayer,
    manjiraPlayer: ManjiraPlayer,
    initialConfig: MasterRhythmConfig,
    onVisualBeat?: VisualBeatHandler
  ) {
    this.context = context;
    this.tablaPlayer = tablaPlayer;
    this.manjiraPlayer = manjiraPlayer;
    this.config = {
      variationId: "basic",
      ...initialConfig,
    };
    this.onVisualBeat = onVisualBeat ?? null;

    this.metronomeGain = context.createGain();
    this.updateMetronomeGain();
    this.metronomeGain.connect(context.destination);
  }

  private updateMetronomeGain(): void {
    const vol = (this.config.metronomeVolume / 100) * (this.config.metronomeEnabled ? 0.35 : 0);
    this.metronomeGain.gain.setValueAtTime(vol, this.context.currentTime);
  }

  public updateConfig(newConfig: Partial<MasterRhythmConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.updateMetronomeGain();

    if (newConfig.tablaVolume !== undefined || newConfig.tablaEnabled !== undefined) {
      const vol = (this.config.tablaVolume / 100) * (this.config.tablaEnabled ? 1 : 0);
      this.tablaPlayer.setVolume(vol);
    }

    if (newConfig.manjiraConfig !== undefined) {
      const vol = (this.config.manjiraConfig.volume / 100) * (this.config.manjiraConfig.enabled ? 1 : 0);
      this.manjiraPlayer.setVolume(vol);
    }
  }

  public setVisualBeatHandler(handler: VisualBeatHandler): void {
    this.onVisualBeat = handler;
  }

  public setTaal(taalId: string): void {
    if (this.config.taalId === taalId) return;
    this.config.taalId = taalId;
    this.config.variationId = "basic";
    this.currentMatraIdx = 0;
    this.currentCycle = 1;
    if (this.isRunning) {
      this.tablaPlayer.stopAll();
      this.manjiraPlayer.stopAll();
      this.nextBeatTime = this.context.currentTime + 0.02;
    }
  }

  public setVariation(variationId: string): void {
    this.config.variationId = variationId;
    if (this.isRunning) {
      this.tablaPlayer.stopAll();
    }
  }

  public async start(): Promise<void> {
    if (this.isRunning) return;

    if (this.context.state === "suspended") {
      await this.context.resume();
    }

    this.isRunning = true;
    this.currentMatraIdx = 0;
    this.currentCycle = 1;
    this.nextBeatTime = this.context.currentTime + 0.04;

    this.scheduleLoop();
  }

  public pause(): void {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.tablaPlayer.stopAll();
    this.manjiraPlayer.stopAll();
  }

  public stop(): void {
    this.pause();
    this.currentMatraIdx = 0;
    this.currentCycle = 1;
  }

  private scheduleLoop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
    }

    // High-precision lookahead: runs every 25ms, schedules audio 120ms ahead
    this.timerId = window.setInterval(() => {
      if (!this.isRunning) return;

      const now = this.context.currentTime;
      while (this.nextBeatTime < now + 0.12) {
        this.scheduleSingleMatra(this.nextBeatTime);
        const secondsPerMatra = 60 / Math.max(30, Math.min(240, this.config.bpm));
        this.nextBeatTime += secondsPerMatra;
      }
    }, 25);
  }

  /**
   * Schedule all subdivision strokes and accents for a complete matra
   */
  private scheduleSingleMatra(matraTime: number): void {
    const taal: TaalPattern = TAAL_CATALOG[this.config.taalId] || TAAL_CATALOG.keherwa;
    const totalMatras = taal.totalMatras;
    const matraIdx = this.currentMatraIdx % totalMatras;

    // Find active variation (fallback to first available)
    const activeVariation: TaalVariation =
      taal.variations.find((v) => v.id === this.config.variationId) || taal.variations[0];

    const matraDef: MatraDefinition =
      activeVariation.matras[matraIdx] || activeVariation.matras[0];

    const isSam = matraDef.type === "sam" || matraIdx === 0;
    const secondsPerMatra = 60 / Math.max(30, Math.min(240, this.config.bpm));

    // 1. Metronome Click Audio (ONLY if explicitly enabled by user)
    if (this.config.metronomeEnabled) {
      this.scheduleMetronomeClick(matraTime, isSam);
    }

    // 2. Schedule All Authentic Tabla Theka Subdivisions within this matra
    if (this.config.tablaEnabled && matraDef.events && matraDef.events.length > 0) {
      matraDef.events.forEach((event) => {
        // Exact hardware audio schedule time with ZERO latency offset
        const strokeTime = matraTime + (event.subdivision * secondsPerMatra);
        const finalTime = Math.max(this.context.currentTime, strokeTime);

        // Play real acoustic tabla stroke with monophonic voice leading
        this.tablaPlayer.playSubdivisionEvent(
          event,
          finalTime,
          this.config.tuningState,
          secondsPerMatra
        );

        // Schedule visual flash for each subdivision stroke
        if (this.onVisualBeat) {
          const delayMs = Math.max(0, (finalTime - this.context.currentTime) * 1000);
          const payload: VisualBeatPayload = {
            matra: matraIdx + 1,
            totalMatras,
            bol: matraDef.displayBol,
            subBol: event.bol,
            isSam,
            marker: matraDef.marker,
            cycle: this.currentCycle,
            taalId: this.config.taalId,
            variationId: activeVariation.id,
            isSubdivision: event.subdivision > 0.0,
          };

          window.setTimeout(() => {
            if (this.isRunning && this.onVisualBeat) {
              this.onVisualBeat(payload);
            }
          }, delayMs);
        }
      });
    } else if (this.onVisualBeat) {
      // Fallback visual update if tabla disabled
      const delayMs = Math.max(0, (matraTime - this.context.currentTime) * 1000);
      const payload: VisualBeatPayload = {
        matra: matraIdx + 1,
        totalMatras,
        bol: matraDef.displayBol,
        subBol: matraDef.displayBol,
        isSam,
        marker: matraDef.marker,
        cycle: this.currentCycle,
        taalId: this.config.taalId,
        variationId: activeVariation.id,
        isSubdivision: false,
      };

      window.setTimeout(() => {
        if (this.isRunning && this.onVisualBeat) {
          this.onVisualBeat(payload);
        }
      }, delayMs);
    }

    // 3. Manjira Audio Accents (ONLY if explicitly enabled)
    if (this.config.manjiraConfig.enabled) {
      this.scheduleManjiraAccent(matraTime, matraIdx, isSam, totalMatras, matraDef, secondsPerMatra);
    }

    // Advance to next matra
    this.currentMatraIdx = (this.currentMatraIdx + 1) % totalMatras;
    if (this.currentMatraIdx === 0) {
      this.currentCycle += 1;
    }
  }

  private scheduleMetronomeClick(time: number, isSam: boolean): void {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(isSam ? 1760 : 1320, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(isSam ? 0.35 : 0.22, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    gain.connect(this.metronomeGain);

    osc.start(time);
    osc.stop(time + 0.05);

    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Disposed
      }
    };
  }

  private scheduleManjiraAccent(
    time: number,
    matraIdx: number,
    isSam: boolean,
    totalMatras: number,
    matraDef: MatraDefinition,
    secondsPerMatra: number
  ): void {
    const { accentMode, soundType, cycleInterval } = this.config.manjiraConfig;

    switch (accentMode) {
      case "sam":
        if (isSam) {
          this.manjiraPlayer.playChime(soundType, time, 1.1);
        }
        break;

      case "beat":
        if (isSam || matraDef.type === "taali") {
          this.manjiraPlayer.playChime(soundType, time, isSam ? 1.05 : 0.85);
        }
        break;

      case "subdivision":
        // Play main stroke on beat, soft clink on upbeat
        this.manjiraPlayer.playChime(soundType, time, isSam ? 1.0 : 0.8);
        this.manjiraPlayer.playChime("soft", time + secondsPerMatra * 0.5, 0.65);
        break;

      case "cycle":
        const interval = Math.max(1, cycleInterval || 1);
        if (isSam && this.currentCycle % interval === 1) {
          this.manjiraPlayer.playChime(soundType, time, 1.15);
        }
        break;
    }
  }

  public dispose(): void {
    this.stop();
    try {
      this.metronomeGain.disconnect();
    } catch {
      // Ignored
    }
  }
}
