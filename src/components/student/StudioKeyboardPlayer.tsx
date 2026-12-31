"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { HarmoniumAudioEngine } from "@/components/course/HarmoniumAudioEngine";
import { HarmoniumKeyboard } from "@/components/course/HarmoniumKeyboard";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const midiToToneNote = (midi: number) => `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
type AudioPreviewRequest = { key: string; pitches: number[]; durationMs?: number };

export function StudioKeyboardPlayer({
  rootSemitone = 0,
  highlightedPitches = new Set<number>(),
  label = "Harmonium Keyboard",
  chordNotesToPreview,
  autoPreviewRequest,
  onPreviewHandlerReady,
  minor = highlightedPitches.has((rootSemitone + 3) % 12) && !highlightedPitches.has((rootSemitone + 4) % 12),
}: {
  rootSemitone?: number;
  highlightedPitches?: ReadonlySet<number>;
  label?: string;
  chordNotesToPreview?: number[] | null;
  autoPreviewRequest?: AudioPreviewRequest | null;
  onPreviewHandlerReady?: (handler: ((request: AudioPreviewRequest) => void) | null) => void;
  /** The key is minor. Without it, the highlighted scale or chord on the root decides. */
  minor?: boolean;
}) {
  const engineRef = useRef<HarmoniumAudioEngine | null>(null);
  const previewTimeoutRef = useRef<number | null>(null);
  const previewedMidiRef = useRef<number[]>([]);
  const heldRef = useRef(new Set<number>());
  const pressRef = useRef(0);
  const lastAutoPreviewKeyRef = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState("");
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());

  const ensureEngine = useCallback(async () => {
    if (!engineRef.current || engineRef.current.isDisposed) {
      engineRef.current = new HarmoniumAudioEngine();
    }
    if (!loaded) setLoadingAudio(true);
    setAudioError("");
    try {
      await engineRef.current.load("recorded");
      setLoaded(true);
      return engineRef.current;
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : "Could not load harmonium audio.");
      return null;
    } finally {
      setLoadingAudio(false);
    }
  }, [loaded]);

  useEffect(() => {
    const engine = new HarmoniumAudioEngine();
    engineRef.current = engine;
    // A failure here is shown on the first press, which tries again.
    engine.prepare("recorded").catch(() => {});
    return () => {
      if (previewTimeoutRef.current !== null) window.clearTimeout(previewTimeoutRef.current);
      previewedMidiRef.current.forEach((midi) => engineRef.current?.release(midiToToneNote(midi)));
      engineRef.current?.dispose();
    };
  }, []);

  const handleRelease = useCallback((midi: number) => {
    heldRef.current.delete(midi);
    setActiveNotes((prev) => {
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
    engineRef.current?.release(midiToToneNote(midi));
  }, []);

  const handleAttack = useCallback(
    async (midi: number) => {
      heldRef.current.add(midi);
      const press = ++pressRef.current;
      setActiveNotes((prev) => new Set(prev).add(midi));
      const engine = await ensureEngine();
      if (!engine) return;
      // Let go while the sound was still loading: play only the last press, and only briefly.
      if (!heldRef.current.has(midi)) {
        if (pressRef.current !== press) return;
        window.setTimeout(() => {
          if (!heldRef.current.has(midi)) engine.release(midiToToneNote(midi));
        }, 650);
      }
      try {
        engine.attack(midiToToneNote(midi), 0.85);
      } catch {
        // out of mapped range
      }
    },
    [ensureEngine],
  );

  const previewNotes = useCallback(
    async (pitchClasses: number[], durationMs = 950) => {
      const engine = await ensureEngine();
      if (!engine || pitchClasses.length === 0) return;

      if (previewTimeoutRef.current !== null) window.clearTimeout(previewTimeoutRef.current);
      previewedMidiRef.current.forEach((midi) => engine.release(midiToToneNote(midi)));

      const baseOctave = 48; // C3 inside recorded harmonium sample range C2–C5
      const midis = pitchClasses.map((pc, idx) => {
        const prev = idx > 0 ? baseOctave + pitchClasses[idx - 1] : 0;
        let candidate = baseOctave + pc;
        if (idx > 0 && candidate <= prev) candidate += 12;
        return candidate;
      });

      previewedMidiRef.current = midis;
      setActiveNotes(new Set(midis));
      midis.forEach((m) => {
        try {
          engine.attack(midiToToneNote(m), 0.78);
        } catch {
          // ignore
        }
      });

      previewTimeoutRef.current = window.setTimeout(() => {
        const ended = midis.filter((m) => !heldRef.current.has(m));
        ended.forEach((m) => engine.release(midiToToneNote(m)));
        previewedMidiRef.current = [];
        setActiveNotes((previous) => {
          const next = new Set(previous);
          ended.forEach((midi) => next.delete(midi));
          return next;
        });
        previewTimeoutRef.current = null;
      }, Math.max(250, durationMs));
    },
    [ensureEngine],
  );

  const previewByRequest = useCallback((request: AudioPreviewRequest) => {
    lastAutoPreviewKeyRef.current = request.key;
    void previewNotes(request.pitches, request.durationMs);
  }, [previewNotes]);

  useEffect(() => {
    onPreviewHandlerReady?.(previewByRequest);
    return () => onPreviewHandlerReady?.(null);
  }, [onPreviewHandlerReady, previewByRequest]);

  useEffect(() => {
    if (!autoPreviewRequest) {
      lastAutoPreviewKeyRef.current = null;
      return;
    }
    if (lastAutoPreviewKeyRef.current === autoPreviewRequest.key) return;
    lastAutoPreviewKeyRef.current = autoPreviewRequest.key;
    previewByRequest(autoPreviewRequest);
  }, [autoPreviewRequest, previewByRequest]);

  return (
    <div className="jp-surface min-w-0 max-w-full p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="jp-notation text-xs font-semibold text-[var(--jp-muted)]">
          {label}
          {loadingAudio && <span role="status"> · Loading the sound…</span>}
        </span>

        <div className="flex items-center gap-2">
          {chordNotesToPreview && chordNotesToPreview.length > 0 && (
            <button
              type="button"
              disabled={loadingAudio}
              onClick={() => void previewNotes(chordNotesToPreview)}
              className="jp-button jp-button--primary jp-button--sm"
            >
              <Volume2 className="h-3.5 w-3.5" />
              {loadingAudio ? "Loading Audio..." : "Hear Sound"}
            </button>
          )}
        </div>
      </div>

      {audioError && <p role="alert" className="jp-banner jp-banner--danger mb-3 text-xs">{audioError}</p>}

      <HarmoniumKeyboard
        octave={2}
        root={rootSemitone}
        selectedPitches={highlightedPitches}
        displayMode="both"
        minor={minor}
        activeNotes={activeNotes}
        onAttack={(m) => void handleAttack(m)}
        onRelease={handleRelease}
      />
    </div>
  );
}
