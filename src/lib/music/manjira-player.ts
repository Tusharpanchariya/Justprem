/**
 * Authentic Manjira Player
 *
 * Plays recorded bronze and brass hand cymbal samples (`/audio/manjira/*.wav`)
 * with sample-accurate Web Audio timing.
 */

export type ManjiraSoundType = "bright" | "soft";

export type ManjiraAccentMode = "sam" | "beat" | "subdivision" | "cycle";

export interface ManjiraPlayerConfig {
  enabled: boolean;
  accentMode: ManjiraAccentMode;
  soundType: ManjiraSoundType;
  volume: number; // 0 to 100
  cycleInterval: number; // 1, 2, or 4
}

export class ManjiraPlayer {
  private context: AudioContext;
  private outputNode: GainNode;
  private audioBuffers: Map<string, AudioBuffer> = new Map();
  private activeSources: AudioBufferSourceNode[] = [];
  private preloaded = false;

  constructor(context: AudioContext, destinationNode?: AudioNode) {
    this.context = context;
    this.outputNode = context.createGain();
    this.outputNode.gain.setValueAtTime(0.7, context.currentTime);

    if (destinationNode) {
      this.outputNode.connect(destinationNode);
    } else {
      this.outputNode.connect(context.destination);
    }
  }

  public connect(destinationNode: AudioNode): void {
    this.outputNode.disconnect();
    this.outputNode.connect(destinationNode);
  }

  public setVolume(levelNormalized: number): void {
    const clamped = Math.max(0, Math.min(1, levelNormalized));
    const now = this.context.currentTime;
    this.outputNode.gain.setTargetAtTime(clamped, now, 0.015);
  }

  public async preloadAll(): Promise<void> {
    if (this.preloaded) return;
    const sounds: ManjiraSoundType[] = ["bright", "soft"];
    await Promise.all(
      sounds.map(async (sound) => {
        try {
          const res = await fetch(`/audio/manjira/${sound}.wav`);
          if (res.ok) {
            const arr = await res.arrayBuffer();
            const buf = await this.context.decodeAudioData(arr);
            this.audioBuffers.set(sound, buf);
          }
        } catch {
          // Graceful fallback
        }
      })
    );
    this.preloaded = true;
  }

  public stopAll(): void {
    const now = this.context.currentTime;
    this.activeSources.forEach((source) => {
      try {
        source.stop(now + 0.01);
        source.disconnect();
      } catch {
        // Ignored
      }
    });
    this.activeSources = [];
  }

  public playChime(soundType: ManjiraSoundType, time: number, velocity = 1.0): void {
    const buffer = this.audioBuffers.get(soundType);
    if (!buffer) {
      void this.preloadAll();
      return;
    }

    const source = this.context.createBufferSource();
    source.buffer = buffer;

    const gain = this.context.createGain();
    const peak = 0.75 * Math.max(0.4, Math.min(1.2, velocity));
    gain.gain.setValueAtTime(peak, time);

    source.connect(gain);
    gain.connect(this.outputNode);

    source.start(time);
    this.activeSources.push(source);

    source.onended = () => {
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        // Disconnected
      }
      this.activeSources = this.activeSources.filter((s) => s !== source);
    };
  }

  public dispose(): void {
    this.stopAll();
    try {
      this.outputNode.disconnect();
      this.audioBuffers.clear();
    } catch {
      // Ignored
    }
  }
}
