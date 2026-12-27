import { createHash } from "crypto";

export type BunnyDrmMode = "none" | "basic" | "enterprise_mediacage";

export type BunnyPlaybackPayload = {
  mode: "bunny_signed" | "bunny_embed" | "preview_video" | "unconfigured";
  embedUrl: string | null;
  directVideoUrl: string | null;
  thumbnailUrl: string | null;
  expiresAt: string | null;
  drmMode: BunnyDrmMode;
  protection: {
    tokenAuthEnabled: boolean;
    drmSupportedNote: string;
  };
};

const DEFAULT_TOKEN_TTL_SECONDS = 900; // 15 minutes

export function getConfiguredBunnyDrmMode(): BunnyDrmMode {
  const raw = (process.env.BUNNY_DRM_MODE || "none").trim().toLowerCase();
  if (raw === "enterprise" || raw === "enterprise_mediacage") return "enterprise_mediacage";
  if (raw === "basic" || raw === "mediacage_basic") return "basic";
  return "none";
}

/**
 * Generates short-lived SHA-256 token-authenticated Bunny Stream embed URLs.
 * Official Embed View Token Auth spec:
 *   sha256_hex(token_security_key + video_id + expiration_unix_seconds)
 * Never exposes Bunny API keys, raw video IDs unnecessarily, or signing secrets to browser clients.
 */
export function getPlaybackDetails(params: {
  bunnyLibraryId?: string | null;
  bunnyVideoId?: string | null;
  thumbnailUrl?: string | null;
  previewVideoUrl?: string | null;
  startAtSeconds?: number;
  ttlSeconds?: number;
}): BunnyPlaybackPayload {
  const libraryId = (params.bunnyLibraryId || process.env.BUNNY_STREAM_LIBRARY_ID || "").trim();
  const videoId = (params.bunnyVideoId || "").trim();
  const tokenKey = (process.env.BUNNY_STREAM_TOKEN_KEY || "").trim();
  const drmMode = getConfiguredBunnyDrmMode();

  const envTtl = Number(process.env.BUNNY_VIDEO_TOKEN_TTL_SECONDS || DEFAULT_TOKEN_TTL_SECONDS);
  const ttl =
    params.ttlSeconds ??
    (Number.isFinite(envTtl) && envTtl >= 60 && envTtl <= 3600 ? Math.floor(envTtl) : DEFAULT_TOKEN_TTL_SECONDS);

  if (libraryId && videoId) {
    const expiresUnix = Math.floor(Date.now() / 1000) + ttl;
    const expiresAt = new Date(expiresUnix * 1000).toISOString();
    const tParam =
      params.startAtSeconds && params.startAtSeconds > 2
        ? `&t=${Math.floor(params.startAtSeconds)}`
        : "";

    const drmSuffix =
      drmMode === "enterprise_mediacage"
        ? "Hardware-backed MediaCage Enterprise Multi-DRM (Widevine / FairPlay / PlayReady) active where supported by browser & OS."
        : drmMode === "basic"
          ? "MediaCage Basic DRM active (downloaders blocked inside Bunny player). OS screenshot/recording blackout requires MediaCage Enterprise DRM."
          : "Expiring Bunny token authentication and domain restrictions active. Enable MediaCage DRM in Bunny Security for encrypted stream segments.";

    if (tokenKey) {
      const token = createHash("sha256")
        .update(`${tokenKey}${videoId}${expiresUnix}`)
        .digest("hex");

      const embedUrl = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}?token=${token}&expires=${expiresUnix}&autoplay=false&preload=true&responsive=true${tParam}`;

      return {
        mode: "bunny_signed",
        embedUrl,
        directVideoUrl: null,
        thumbnailUrl: params.thumbnailUrl ?? null,
        expiresAt,
        drmMode,
        protection: {
          tokenAuthEnabled: true,
          drmSupportedNote: `Short-lived signed playback (${Math.round(ttl / 60)} min TTL). ${drmSuffix}`,
        },
      };
    }

    const embedUrl = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}?autoplay=false&preload=true&responsive=true${tParam}`;
    return {
      mode: "bunny_embed",
      embedUrl,
      directVideoUrl: null,
      thumbnailUrl: params.thumbnailUrl ?? null,
      expiresAt: null,
      drmMode,
      protection: {
        tokenAuthEnabled: false,
        drmSupportedNote:
          "Bunny Stream embed ready. Set BUNNY_STREAM_TOKEN_KEY in server environment variables and enable Embed View Token Authentication in Bunny Stream Security settings.",
      },
    };
  }

  if (params.previewVideoUrl) {
    return {
      mode: "preview_video",
      embedUrl: null,
      directVideoUrl: params.previewVideoUrl,
      thumbnailUrl: params.thumbnailUrl ?? null,
      expiresAt: null,
      drmMode: "none",
      protection: {
        tokenAuthEnabled: false,
        drmSupportedNote: "Private lesson video. The link works only for your account and expires.",
      },
    };
  }

  return {
    mode: "unconfigured",
    embedUrl: null,
    directVideoUrl: null,
    thumbnailUrl: null,
    expiresAt: null,
    drmMode: "none",
    protection: {
      tokenAuthEnabled: false,
      drmSupportedNote:
        "Upload a lesson video in Admin -> Course Videos and set BUNNY_STREAM_LIBRARY_ID / BUNNY_STREAM_TOKEN_KEY to serve adaptive Bunny Stream playback.",
    },
  };
}

/** Course lessons play the private files in Cloudflare; the Bunny Stream copies no longer exist. */
export function lessonPlayback(lessonId: string) {
  return getPlaybackDetails({ previewVideoUrl: `/api/student/lessons/${encodeURIComponent(lessonId)}/video` });
}
