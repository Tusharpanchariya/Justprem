"use client";

import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import { getImageProps } from "next/image";
import { Captions, CaptionsOff, Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { languageTag } from "@/lib/i18n/languages";
import { hasCaptions, isReadyIn, loadCaptions, type Caption } from "@/lib/i18n/lessonMedia";

const POSTER = getImageProps({ src: "/course_images/108-harmonium-course-poster.jpg", alt: "", width: 960, height: 540 }).props.src;
const SPEEDS = [1, 1.25, 1.5, 0.75];
const CONTROL =
  "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center text-ivory transition-colors hover:text-[#f0b27f] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#f0b27f]";

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

type LessonVideoProps = {
  src: string;
  title: string;
  poster?: string;
  preload?: "none" | "metadata";
  ref?: Ref<HTMLVideoElement>;
  onPlayingChange?: (playing: boolean) => void;
  onLoadedMetadata?: () => void;
  onTimeUpdate?: () => void;
  onPause?: () => void;
  onEnded?: () => void;
  /** Shown beside "Watch again" when the video ends. */
  endAction?: ReactNode;
  /** With this the video follows the language of the page, when the lesson is ready in it. */
  lessonId?: string;
};

/** The lesson player: store colours, and a glow behind the picture that follows the video. */
export function LessonVideo({
  src,
  title,
  poster = POSTER,
  preload = "metadata",
  ref,
  onPlayingChange,
  onLoadedMetadata,
  onTimeUpdate,
  onPause,
  onEnded,
  endAction,
  lessonId = "",
}: LessonVideoProps) {
  const { language, voices } = useLanguage();
  const translated = hasCaptions(lessonId, language);
  const source = voices && isReadyIn(lessonId, language) ? `${src}?lang=${language}` : src;
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const glow = useRef<HTMLCanvasElement>(null);
  const idle = useRef<number>(undefined);
  // A dropped connection or an expired link is retried from the same second before the student sees an error.
  const retry = useRef({ count: 0, at: 0 });
  const retryTimer = useRef<number>(undefined);
  const lastTime = useRef(0);
  useImperativeHandle(ref, () => video.current as HTMLVideoElement, []);

  const [state, setState] = useState<"new" | "playing" | "paused" | "ended" | "failed">("new");
  const [waiting, setWaiting] = useState(false);
  const [awake, setAwake] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [captionsOn, setCaptionsOn] = useState(true);
  const playing = state === "playing";
  const caption = captionsOn && translated && state !== "new" && state !== "ended" ? captions.findLast(([start]) => start <= time)?.[1] : undefined;

  const wake = () => {
    setAwake(true);
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => setAwake(false), 2600);
  };

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    wake();
    if (!el.paused) return el.pause();
    if (state === "failed") {
      retry.current = { count: 0, at: lastTime.current };
      el.load();
    }
    // A failed start is shown by onError; a refused one leaves the play button in place.
    el.play().catch(() => {});
  };

  const seek = (to: number) => {
    const el = video.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = Math.min(el.duration, Math.max(0, to));
    setTime(el.currentTime);
    if (state === "ended") setState("paused");
    wake();
  };

  const changeVolume = (to: number) => {
    const el = video.current;
    if (!el) return;
    el.volume = to;
    el.muted = to === 0;
  };

  const changeSpeed = () => {
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    if (video.current) {
      video.current.playbackRate = next;
      video.current.defaultPlaybackRate = next;
    }
    setSpeed(next);
  };

  const toggleMuted = () => {
    if (video.current) video.current.muted = !video.current.muted;
  };

  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (frame.current?.requestFullscreen) return void frame.current.requestFullscreen().catch(() => {});
    // iPhones only allow the video itself to fill the screen.
    (video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || state === "new") return;
    const target = event.target as HTMLElement;
    if (target.closest("[data-own-keys]")) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => seek(time - 5),
      ArrowRight: () => seek(time + 5),
      k: toggle,
      m: toggleMuted,
      f: toggleFull,
    };
    if (!target.closest("button, a")) actions[" "] = toggle;
    const action = actions[event.key];
    if (!action) return void wake();
    event.preventDefault();
    action();
  };

  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      window.clearTimeout(idle.current);
      window.clearTimeout(retryTimer.current);
    };
  }, []);

  // Another language goes on from the same second, playing if it was playing.
  const shownSource = useRef(source);
  const wasPlaying = useRef(false);
  useEffect(() => {
    wasPlaying.current = playing;
  }, [playing]);
  useEffect(() => {
    if (shownSource.current === source) return;
    shownSource.current = source;
    retry.current = { count: 0, at: lastTime.current };
    if (wasPlaying.current) video.current?.play().catch(() => {});
  }, [source]);

  useEffect(() => {
    if (!translated) return;
    let left = false;
    loadCaptions(lessonId, language)
      .then((lines) => {
        if (!left) setCaptions(lines);
      })
      .catch(() => {});
    return () => {
      left = true;
    };
  }, [translated, lessonId, language]);

  // A tiny copy of the picture, blurred by CSS, is enough for the glow.
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = glow.current?.getContext("2d");
    const timer = window.setInterval(() => {
      if (!context || !video.current || document.hidden) return;
      // Half see-through, so the theme colours behind it keep the glow warm in dark scenes.
      context.clearRect(0, 0, 32, 18);
      context.globalAlpha = 0.45;
      context.drawImage(video.current, 0, 0, 32, 18);
    }, 200);
    return () => window.clearInterval(timer);
  }, [playing]);

  const share = (value: number) => (duration ? `${(value / duration) * 100}%` : "0%");

  return (
    <div className="relative isolate">
      <canvas ref={glow} width={32} height={18} aria-hidden="true" className="jp-player-glow" />
      <div
        ref={frame}
        role="group"
        aria-label={`Video: ${title}`}
        onKeyDown={onKeyDown}
        onPointerMove={wake}
        className={`jp-player relative overflow-hidden bg-forest ${full ? "h-full w-full" : ""} ${
          full && playing && !awake ? "cursor-none" : ""
        }`}
      >
        <div className={`@container relative ${full ? "h-full" : "aspect-video"}`}>
        <video
          ref={video}
          src={source}
          poster={poster}
          preload={preload}
          playsInline
          disablePictureInPicture
          aria-label={title}
          onContextMenu={(event) => event.preventDefault()}
          onClick={(event) => {
            // On a phone the first tap brings the controls back; it does not stop the video.
            if (full && playing && !awake && (event.nativeEvent as PointerEvent).pointerType === "touch") return wake();
            toggle();
          }}
          onDoubleClick={toggleFull}
          onPlay={() => {
            setState("playing");
            onPlayingChange?.(true);
            wake();
          }}
          onPause={() => {
            setState((now) => (now === "failed" ? now : "paused"));
            onPlayingChange?.(false);
            onPause?.();
          }}
          onEnded={() => {
            setState("ended");
            onEnded?.();
          }}
          onError={(event) => {
            const el = event.currentTarget;
            if (playing && retry.current.count < 3) {
              retry.current = { count: retry.current.count + 1, at: lastTime.current };
              setWaiting(true);
              retryTimer.current = window.setTimeout(() => {
                el.load();
                el.play().catch(() => {});
              }, 700 * retry.current.count);
              return;
            }
            setState("failed");
            setWaiting(false);
            onPlayingChange?.(false);
          }}
          onLoadedMetadata={(event) => {
            setDuration(event.currentTarget.duration);
            if (retry.current.at > 0) {
              event.currentTarget.currentTime = retry.current.at;
            } else {
              onLoadedMetadata?.();
            }
          }}
          onTimeUpdate={({ currentTarget: { currentTime } }) => {
            setTime(currentTime);
            // Reloading a broken video reports 0; that is not where the student was.
            if (currentTime > 0) lastTime.current = currentTime;
            onTimeUpdate?.();
          }}
          onProgress={({ currentTarget: { buffered: ranges } }) =>
            setBuffered(ranges.length ? ranges.end(ranges.length - 1) : 0)
          }
          onVolumeChange={(event) => {
            setVolume(event.currentTarget.volume);
            setMuted(event.currentTarget.muted);
          }}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => {
            setWaiting(false);
            retry.current = { count: 0, at: 0 };
          }}
          onCanPlay={() => setWaiting(false)}
          className={`h-full w-full ${full ? "object-contain" : "object-cover"}`}
        />

        {caption && (
          <p
            lang={languageTag(language)}
            data-no-translate
            className={`jp-caption pointer-events-none absolute inset-x-[6%] text-balance text-center transition-[bottom] duration-300 ${
              full && (!playing || awake) ? "bottom-[max(6rem,10.5%)]" : "bottom-[10.5%]"
            }`}
          >
            <span>{caption}</span>
          </p>
        )}

        {waiting && playing && (
          <span role="status" aria-label="Loading" className="jp-player-wait pointer-events-none absolute left-1/2 top-1/2" />
        )}

        {!playing && state !== "ended" && (
          <button
            type="button"
            onClick={toggle}
            aria-label={`Play ${title}`}
            className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-5"
          >
            <span className="jp-player-play flex h-20 w-20 items-center justify-center rounded-full text-ivory transition-transform duration-300 group-hover:scale-110 group-active:scale-95 sm:h-24 sm:w-24">
              <Play aria-hidden="true" className="ml-1 h-8 w-8 fill-current sm:h-9 sm:w-9" />
            </span>
            {state === "failed" && (
              <span role="alert" className="bg-ivory px-4 py-2 text-base text-charcoal">
                The video did not load. Tap to try again.
              </span>
            )}
          </button>
        )}

        {state === "ended" && (
          <div className="jp-player-end absolute inset-0 flex flex-wrap content-center items-center justify-center gap-3 px-4">
            <button
              type="button"
              onClick={toggle}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 bg-ivory px-6 text-sm font-medium text-forest transition-colors hover:bg-sage"
            >
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Watch again
            </button>
            {endAction}
          </div>
        )}

        </div>

        {/* Under the picture, so subtitles stay readable; over it only in full screen. */}
        <div
          className={`jp-player-bar px-3 pb-1 pt-1.5 sm:px-5 ${
            full
              ? `absolute inset-x-0 bottom-0 transition-opacity duration-300 has-[:focus-visible]:opacity-100 ${
                  !playing || awake ? "opacity-100" : "pointer-events-none opacity-0"
                }`
              : ""
          }`}
        >
          <input
            type="range"
            min={0}
            max={duration || 1}
            step="any"
            value={time}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Position in the video"
            aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            className="jp-seek jp-seek--time w-full"
            style={{ "--at": share(time), "--ready": share(buffered) } as React.CSSProperties}
          />
          <div className="flex items-center">
            <button type="button" onClick={toggle} aria-label={playing ? "Pause" : "Play"} className={CONTROL}>
              {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
            </button>
            <button type="button" onClick={() => seek(time - 10)} aria-label="Back 10 seconds" className={CONTROL}>
              <RotateCcw className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={() => seek(time + 10)} aria-label="Forward 10 seconds" className={CONTROL}>
              <RotateCw className="h-[18px] w-[18px]" />
            </button>
            <button type="button" onClick={toggleMuted} aria-label={muted ? "Sound on" : "Sound off"} className={CONTROL}>
              {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </button>
            <input
              data-own-keys
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(event) => changeVolume(Number(event.target.value))}
              aria-label="Volume"
              className="jp-seek mr-3 hidden w-20 sm:block"
              style={{ "--at": `${(muted ? 0 : volume) * 100}%`, "--ready": "0%" } as React.CSSProperties}
            />
            <span className="ml-1 whitespace-nowrap text-sm tabular-nums text-ivory">
              {clock(time)} <span className="text-ivory/65">/ {clock(duration)}</span>
            </span>
            <button
              type="button"
              onClick={changeSpeed}
              aria-label={`Speed ${speed} times. Change speed`}
              className={`${CONTROL} ml-auto text-sm font-medium tabular-nums`}
            >
              {speed}x
            </button>
            {translated && (
              <button
                type="button"
                onClick={() => setCaptionsOn(!captionsOn)}
                aria-label="Subtitles"
                aria-pressed={captionsOn}
                className={CONTROL}
              >
                {captionsOn ? <Captions className="h-5 w-5" /> : <CaptionsOff className="h-5 w-5" />}
              </button>
            )}
            <button type="button" onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} className={CONTROL}>
              {full ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
