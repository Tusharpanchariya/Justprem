/**
 * Master Devotional Audio Engine
 *
 * Coordinates Web Audio context, Tone.js timing, sample preloading,
 * and synchronized rhythm accompaniment.
 */

import { TablaPlayer } from "./tabla-player";
import { ManjiraPlayer, ManjiraPlayerConfig } from "./manjira-player";
import { RhythmScheduler, VisualBeatHandler } from "./rhythm-scheduler";
import { computeTablaTuning, TablaTuningState } from "./tabla-tuning";
import { ChromaticScale, normalizeHarmoniumScale } from "./scale-reference";
import { TAAL_CATALOG, TaalVariation } from "./taal-library";

export interface AudioEngineOptions {
  bpm?: number;
  taalId?: string;
  variationId?: string;
  harmoniumSa?: string;
  metronomeEnabled?: boolean;
  metronomeVolume?: number;
  tablaEnabled?: boolean;
  tablaVolume?: number;
  manjiraEnabled?: boolean;
  manjiraVolume?: number;
  manjiraAccentMode?: "sam" | "beat" | "subdivision" | "cycle";
  manjiraSoundType?: "bright" | "soft";
  tablaTuningMode?: "auto" | "manual";
  manualTuningNote?: ChromaticScale;
}

export class MasterAudioEngine {
  private context: AudioContext | null = null;
  private tablaPlayer: TablaPlayer | null = null;
  private manjiraPlayer: ManjiraPlayer | null = null;
  private scheduler: RhythmScheduler | null = null;

  private bpm: number;
  private taalId: string;
  private variationId: string;
  private harmoniumSa: ChromaticScale;
  private tuningMode: "auto" | "manual";
  private manualNote: ChromaticScale;
  private tuningState: TablaTuningState;

  private metronomeEnabled: boolean;
  private metronomeVolume: number;
  private tablaEnabled: boolean;
  private tablaVolume: number;
  private manjiraConfig: ManjiraPlayerConfig;

  private onVisualBeat: VisualBeatHandler | null = null;

  constructor(options: AudioEngineOptions = {}) {
    this.bpm = options.bpm ?? 80;
    this.taalId = options.taalId ?? "keherwa";
    this.variationId = options.variationId ?? "basic";
    this.harmoniumSa = normalizeHarmoniumScale(options.harmoniumSa ?? "C");
    this.tuningMode = options.tablaTuningMode ?? "auto";
    this.manualNote = options.manualTuningNote ?? "C";

    this.tuningState = computeTablaTuning(
      this.harmoniumSa,
      this.tuningMode,
      this.manualNote
    );

    this.metronomeEnabled = options.metronomeEnabled ?? true;
    this.metronomeVolume = options.metronomeVolume ?? 65;
    this.tablaEnabled = options.tablaEnabled ?? true;
    this.tablaVolume = options.tablaVolume ?? 85;

    this.manjiraConfig = {
      enabled: options.manjiraEnabled ?? false,
      accentMode: options.manjiraAccentMode ?? "sam",
      soundType: options.manjiraSoundType ?? "bright",
      volume: options.manjiraVolume ?? 70,
      cycleInterval: 1,
    };
  }

  private getAudioContext(): AudioContext {
    if (!this.context || this.context.state === "closed") {
      const AudioCtx =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      this.context = new AudioCtx();
    }
    return this.context;
  }

  private initModules(): void {
    const ctx = this.getAudioContext();

    if (!this.tablaPlayer) {
      this.tablaPlayer = new TablaPlayer(ctx);
      void this.tablaPlayer.preloadAll();
    }

    if (!this.manjiraPlayer) {
      this.manjiraPlayer = new ManjiraPlayer(ctx);
      void this.manjiraPlayer.preloadAll();
    }

    if (!this.scheduler) {
      this.scheduler = new RhythmScheduler(
        ctx,
        this.tablaPlayer,
        this.manjiraPlayer,
        {
          bpm: this.bpm,
          taalId: this.taalId,
          variationId: this.variationId,
          metronomeEnabled: this.metronomeEnabled,
          metronomeVolume: this.metronomeVolume,
          tablaEnabled: this.tablaEnabled,
          tablaVolume: this.tablaVolume,
          manjiraConfig: this.manjiraConfig,
          tuningState: this.tuningState,
        },
        this.onVisualBeat ?? undefined
      );
    }
  }

  public async preloadAudio(): Promise<void> {
    this.initModules();
    if (this.tablaPlayer) await this.tablaPlayer.preloadAll();
    if (this.manjiraPlayer) await this.manjiraPlayer.preloadAll();
  }

  public setVisualBeatHandler(handler: VisualBeatHandler): void {
    this.onVisualBeat = handler;
    if (this.scheduler) {
      this.scheduler.setVisualBeatHandler(handler);
    }
  }

  public async start(): Promise<void> {
    this.initModules();
    if (this.scheduler) {
      await this.scheduler.start();
    }
  }

  public pause(): void {
    if (this.scheduler) {
      this.scheduler.pause();
    }
  }

  public stop(): void {
    if (this.scheduler) {
      this.scheduler.stop();
    }
  }

  public setBpm(newBpm: number): void {
    this.bpm = newBpm;
    if (this.scheduler) {
      this.scheduler.updateConfig({ bpm: newBpm });
    }
  }

  public setTaal(newTaalId: string): void {
    this.taalId = newTaalId;
    this.variationId = "basic";
    if (this.scheduler) {
      this.scheduler.setTaal(newTaalId);
    }
  }

  public setVariation(newVariationId: string): void {
    this.variationId = newVariationId;
    if (this.scheduler) {
      this.scheduler.setVariation(newVariationId);
    }
  }

  public getVariation(): string {
    return this.variationId;
  }

  public getAvailableVariations(): TaalVariation[] {
    const taal = TAAL_CATALOG[this.taalId] || TAAL_CATALOG.keherwa;
    return taal.variations;
  }

  public setHarmoniumScale(newScale: string): void {
    this.harmoniumSa = normalizeHarmoniumScale(newScale);
    this.tuningState = computeTablaTuning(
      this.harmoniumSa,
      this.tuningMode,
      this.manualNote
    );
    if (this.scheduler) {
      this.scheduler.updateConfig({ tuningState: this.tuningState });
    }
  }

  public setManualTuning(scale: ChromaticScale): void {
    this.tuningMode = "manual";
    this.manualNote = scale;
    this.tuningState = computeTablaTuning(
      this.harmoniumSa,
      "manual",
      scale
    );
    if (this.scheduler) {
      this.scheduler.updateConfig({ tuningState: this.tuningState });
    }
  }

  public resetTuningToAuto(): void {
    this.tuningMode = "auto";
    this.tuningState = computeTablaTuning(
      this.harmoniumSa,
      "auto"
    );
    if (this.scheduler) {
      this.scheduler.updateConfig({ tuningState: this.tuningState });
    }
  }

  public getTuningState(): TablaTuningState {
    return this.tuningState;
  }

  public setMetronomeEnabled(enabled: boolean): void {
    this.metronomeEnabled = enabled;
    if (this.scheduler) {
      this.scheduler.updateConfig({ metronomeEnabled: enabled });
    }
  }

  public setMetronomeVolume(vol: number): void {
    this.metronomeVolume = vol;
    if (this.scheduler) {
      this.scheduler.updateConfig({ metronomeVolume: vol });
    }
  }

  public setTablaEnabled(enabled: boolean): void {
    this.tablaEnabled = enabled;
    if (this.scheduler) {
      this.scheduler.updateConfig({ tablaEnabled: enabled });
    }
  }

  public setTablaVolume(vol: number): void {
    this.tablaVolume = vol;
    if (this.scheduler) {
      this.scheduler.updateConfig({ tablaVolume: vol });
    }
  }

  public setManjiraConfig(partial: Partial<ManjiraPlayerConfig>): void {
    this.manjiraConfig = { ...this.manjiraConfig, ...partial };
    if (this.scheduler) {
      this.scheduler.updateConfig({ manjiraConfig: this.manjiraConfig });
    }
  }

  public dispose(): void {
    if (this.scheduler) {
      this.scheduler.dispose();
      this.scheduler = null;
    }
    if (this.tablaPlayer) {
      this.tablaPlayer.dispose();
      this.tablaPlayer = null;
    }
    if (this.manjiraPlayer) {
      this.manjiraPlayer.dispose();
      this.manjiraPlayer = null;
    }
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
      this.context = null;
    }
  }
}
