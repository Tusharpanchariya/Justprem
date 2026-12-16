export type PlayerJsInstance = {
  on: (event: string, cb: (data?: unknown) => void) => void;
  off?: (event: string, cb?: (data?: unknown) => void) => void;
  setCurrentTime?: (seconds: number) => void;
  play?: () => void;
  pause?: () => void;
  supports?: (type: string, name: string) => boolean;
  send?: (payload: Record<string, unknown>) => void;
};

declare global {
  interface Window {
    playerjs?: {
      Player: new (elementOrId: string | HTMLIFrameElement) => PlayerJsInstance;
    };
  }
}

let playerJsLoadPromise: Promise<void> | null = null;

export function ensureBunnyPlayerJs(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.playerjs?.Player) return Promise.resolve();
  if (playerJsLoadPromise) return playerJsLoadPromise;

  playerJsLoadPromise = new Promise<void>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-bunny-playerjs="1"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => resolve(), { once: true });
      window.setTimeout(() => resolve(), 2500);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://assets.mediadelivery.net/playerjs/player-0.1.0.min.js";
    script.async = true;
    script.dataset.bunnyPlayerjs = "1";
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
    window.setTimeout(() => resolve(), 3000);
  });

  return playerJsLoadPromise;
}

export function getIframeReferrerPolicy(): "no-referrer" | "strict-origin-when-cross-origin" {
  if (typeof window === "undefined") return "strict-origin-when-cross-origin";
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1"
    ? "no-referrer"
    : "strict-origin-when-cross-origin";
}

/**
 * Respects mobile save-data mode and slow 2G connections when deciding whether
 * to pre-warm metadata & playback authorization for the immediate next lesson.
 */
export function shouldPreloadNextLesson(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const conn = nav.connection;
  if (!conn) return true;
  if (conn.saveData) return false;
  if (conn.effectiveType === "slow-2g" || conn.effectiveType === "2g") return false;
  return true;
}

/**
 * Attaches Player.js event listeners to a persistent Bunny Stream iframe and
 * returns a deterministic cleanup callback preventing listener accumulation on switch.
 */
export function attachBunnyPlayerBridge(
  iframe: HTMLIFrameElement,
  handlers: {
    startPositionSeconds: number;
    onReady?: () => void;
    onBuffering?: (isBuffering: boolean) => void;
    onProgressTick?: (seconds: number, durationSeconds: number) => void;
    onPaused?: (seconds: number, durationSeconds: number) => void;
    onEnded?: (durationSeconds: number) => void;
    onError?: () => void;
  },
): () => void {
  let disposed = false;
  let player: PlayerJsInstance | null = null;
  let lastSeconds = handlers.startPositionSeconds || 0;
  let duration = 0;

  const readyCb = () => {
    if (disposed) return;
    handlers.onBuffering?.(false);
    handlers.onReady?.();
    if (handlers.startPositionSeconds > 2 && player) {
      try {
        if (
          typeof player.setCurrentTime === "function" &&
          (!player.supports || player.supports("method", "setCurrentTime"))
        ) {
          player.setCurrentTime(handlers.startPositionSeconds);
        }
      } catch {
        // Initial seek is also passed via Bunny's ?t= embed parameter
      }
    }
  };

  const timeUpdateCb = (raw?: unknown) => {
    if (disposed || !raw || typeof raw !== "object") return;
    const d = raw as { seconds?: number; duration?: number };
    const sec = Math.floor(Number(d.seconds || 0));
    const dur = Math.floor(Number(d.duration || 0));
    if (sec > 0) lastSeconds = sec;
    if (dur > 0) duration = dur;
    handlers.onBuffering?.(false);
    handlers.onProgressTick?.(sec, dur);
  };

  const playCb = () => {
    if (!disposed) handlers.onBuffering?.(false);
  };

  const bufferCb = () => {
    if (!disposed) handlers.onBuffering?.(true);
  };

  const pauseCb = () => {
    if (!disposed) handlers.onPaused?.(lastSeconds, duration);
  };

  const endedCb = () => {
    if (!disposed) handlers.onEnded?.(duration || lastSeconds);
  };

  const errorCb = (raw?: unknown) => {
    if (disposed) return;
    // Ignore non-fatal Player.js RPC control warnings (e.g. unsupported method responses)
    if (raw && typeof raw === "object") {
      const payload = raw as { code?: number; msg?: string };
      if (payload.code === 2 || (typeof payload.msg === "string" && payload.msg.includes("Invalid Method"))) {
        return;
      }
    }
    handlers.onError?.();
  };

  void ensureBunnyPlayerJs().then(() => {
    if (disposed || !window.playerjs?.Player) return;
    try {
      player = new window.playerjs.Player(iframe);
      player.on("ready", readyCb);
      player.on("timeupdate", timeUpdateCb);
      player.on("play", playCb);
      player.on("pause", pauseCb);
      player.on("ended", endedCb);
      player.on("error", errorCb);
      if (player.supports?.("event", "buffering")) {
        player.on("buffering", bufferCb);
      }
    } catch {
      // Non-fatal: iframe remains interactive directly
    }
  });

  return () => {
    disposed = true;
    if (player?.off) {
      try {
        player.off("ready", readyCb);
        player.off("timeupdate", timeUpdateCb);
        player.off("play", playCb);
        player.off("pause", pauseCb);
        player.off("ended", endedCb);
        player.off("error", errorCb);
        player.off("buffering", bufferCb);
      } catch {
        // ignore off errors
      }
    }
    player = null;
  };
}
