"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import {
  attachBunnyPlayerBridge,
  getIframeReferrerPolicy,
} from "@/lib/video/playerLifecycle";

const subscribeToBrowserLocation = () => () => {};
const getServerReferrerPolicy = () => null;

export function BunnyLessonPlayer({
  embedUrl,
  title,
  thumbnailUrl,
  expiresAt,
  startPositionSeconds,
  isSwitching = false,
  onProgressTick,
  onPaused,
  onCompleted,
  onHeartbeat,
  onRetryStream,
}: {
  embedUrl: string;
  title: string;
  thumbnailUrl?: string | null;
  expiresAt?: string | null;
  startPositionSeconds: number;
  isSwitching?: boolean;
  onProgressTick: (seconds: number, durationSeconds: number) => void;
  onPaused?: (seconds: number, durationSeconds: number) => void;
  onCompleted: (durationSeconds: number) => void;
  onHeartbeat?: () => void;
  onRetryStream?: () => void;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastHeartbeatRef = useRef<number>(0);

  // Keep latest callbacks in refs so the persistent bridge never tears down just from prop reference changes
  const callbacksRef = useRef({
    onProgressTick,
    onPaused,
    onCompleted,
    onHeartbeat,
  });
  useEffect(() => {
    callbacksRef.current = {
      onProgressTick,
      onPaused,
      onCompleted,
      onHeartbeat,
    };
  }, [onProgressTick, onPaused, onCompleted, onHeartbeat]);

  const referrerPolicy = useSyncExternalStore(
    subscribeToBrowserLocation,
    getIframeReferrerPolicy,
    getServerReferrerPolicy,
  );
  const [frameState, setFrameState] = useState({
    embedUrl,
    ready: false,
    buffering: false,
    loadError: false,
  });
  const currentFrameState = frameState.embedUrl === embedUrl
    ? frameState
    : { embedUrl, ready: false, buffering: false, loadError: false };
  const updateCurrentFrameState = useCallback((
    updates: Partial<Pick<typeof frameState, "ready" | "buffering" | "loadError">>,
  ) => {
    setFrameState((previous) => ({
      ...(previous.embedUrl === embedUrl
        ? previous
        : { embedUrl, ready: false, buffering: false, loadError: false }),
      ...updates,
    }));
  }, [embedUrl]);

  // Proactive background renewal 60s before short-lived token expiration
  useEffect(() => {
    if (!expiresAt || !onRetryStream) return;
    const expiryMs = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) return;
    const renewDelayMs = Math.max(30_000, expiryMs - Date.now() - 60_000);
    const t = window.setTimeout(() => {
      onRetryStream();
    }, renewDelayMs);
    return () => window.clearTimeout(t);
  }, [expiresAt, onRetryStream]);

  // Reuse persistent iframe DOM node; cleanly detach and re-attach Player.js listeners on embedUrl switch
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !referrerPolicy) return;

    const cleanup = attachBunnyPlayerBridge(iframe, {
      startPositionSeconds,
      onReady: () => updateCurrentFrameState({ ready: true }),
      onBuffering: (isBuf) => updateCurrentFrameState({ buffering: isBuf }),
      onProgressTick: (seconds, durationSeconds) => {
        callbacksRef.current.onProgressTick(seconds, durationSeconds);
        const now = Date.now();
        if (callbacksRef.current.onHeartbeat && now - lastHeartbeatRef.current >= 30_000) {
          lastHeartbeatRef.current = now;
          callbacksRef.current.onHeartbeat();
        }
      },
      onPaused: (seconds, durationSeconds) => {
        callbacksRef.current.onPaused?.(seconds, durationSeconds);
      },
      onEnded: (durationSeconds) => {
        callbacksRef.current.onCompleted(durationSeconds);
      },
      onError: () => updateCurrentFrameState({ loadError: true }),
    });

    return cleanup;
  }, [embedUrl, referrerPolicy, startPositionSeconds, updateCurrentFrameState]);

  const showOverlaySpinner = isSwitching || (!currentFrameState.ready && !currentFrameState.loadError);

  return (
    <div className="relative aspect-video w-full bg-black">
      {showOverlaySpinner && (
        <div
          className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-black/70 text-white/90 transition-opacity duration-200"
          style={
            thumbnailUrl
              ? {
                  backgroundImage: `linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0.78)), url(${thumbnailUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <Loader2 className="h-7 w-7 animate-spin text-[#efd09a]" />
          <p className="mt-2 text-xs tracking-wide text-white/85">
            {isSwitching ? "Switching lesson..." : "Preparing adaptive stream..."}
          </p>
        </div>
      )}

      {currentFrameState.ready && currentFrameState.buffering && !isSwitching && !currentFrameState.loadError && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-[11px] text-white/90 backdrop-blur-xs">
          <Loader2 className="h-3 w-3 animate-spin text-[#efd09a]" />
          <span>Buffering...</span>
        </div>
      )}

      {currentFrameState.loadError ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#0f1713] px-6 text-center text-white">
          <p className="font-serif text-lg">Video stream session expired or interrupted</p>
          <p className="mt-1 max-w-md text-xs text-white/70">
            Click below to obtain a fresh, authorized playback token and resume from where you left off.
          </p>
          {onRetryStream && (
            <button
              type="button"
              onClick={() => {
                updateCurrentFrameState({ loadError: false, ready: false });
                onRetryStream();
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#9c5a3c] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Authorized Stream
            </button>
          )}
        </div>
      ) : referrerPolicy ? (
        <iframe
          ref={iframeRef}
          src={embedUrl}
          title={title}
          loading="eager"
          referrerPolicy={referrerPolicy}
          allow="accelerometer; gyroscope; autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          onLoad={() => updateCurrentFrameState({ ready: true, loadError: false })}
          onError={() => updateCurrentFrameState({ loadError: true })}
          className="h-full w-full border-0"
        />
      ) : null}
    </div>
  );
}
