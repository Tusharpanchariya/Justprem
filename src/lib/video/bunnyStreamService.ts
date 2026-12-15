import { createHash, createHmac, timingSafeEqual } from "crypto";

export const BUNNY_STREAM_API_BASE = "https://video.bunnycdn.com";
export const BUNNY_STREAM_TUS_ENDPOINT = "https://video.bunnycdn.com/tusupload";
export const BUNNY_EMBED_BASE = "https://iframe.mediadelivery.net/embed";

export type CourseVideoProcessingStatus =
  | "pending"
  | "uploading"
  | "uploaded"
  | "processing"
  | "ready"
  | "failed";

export type BunnyConfigState = {
  configured: boolean;
  libraryId: string;
  apiKey: string;
  tokenKey: string;
  cdnHostname: string;
  webhookSecret: string;
  tokenTtlSeconds: number;
};

export type BunnyVideoDetails = {
  guid: string;
  videoLibraryId: number;
  collectionId: string | null;
  title: string;
  status: number;
  processingStatus: CourseVideoProcessingStatus;
  encodeProgress: number;
  length: number;
  storageSize: number;
  thumbnailFileName: string | null;
  thumbnailUrl: string | null;
  playbackUrl: string;
  availableResolutions: string | null;
  dateUploaded: string | null;
};

export type BunnyUploadAuthorization = {
  endpoint: string;
  libraryId: string;
  videoId: string;
  collectionId: string | null;
  expirationTime: number;
  signature: string;
  metadata: {
    filetype: string;
    title: string;
    collection?: string;
  };
};

export class BunnyStreamApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = "BUNNY_API_ERROR") {
    super(message);
    this.name = "BunnyStreamApiError";
    this.status = status;
    this.code = code;
  }
}

export function getBunnyConfig(): BunnyConfigState {
  const libraryId = (process.env.BUNNY_STREAM_LIBRARY_ID || "").trim();
  const apiKey = (process.env.BUNNY_STREAM_API_KEY || "").trim();
  const tokenKey = (process.env.BUNNY_STREAM_TOKEN_KEY || "").trim();
  const cdnHostname = (process.env.BUNNY_STREAM_CDN_HOSTNAME || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const webhookSecret = (process.env.BUNNY_STREAM_WEBHOOK_SECRET || "").trim();
  const rawTtl = Number(process.env.BUNNY_VIDEO_TOKEN_TTL_SECONDS || 1800);
  const tokenTtlSeconds =
    Number.isFinite(rawTtl) && rawTtl >= 60 && rawTtl <= 14_400 ? Math.floor(rawTtl) : 1800;

  return {
    configured: Boolean(libraryId && apiKey),
    libraryId,
    apiKey,
    tokenKey,
    cdnHostname,
    webhookSecret,
    tokenTtlSeconds,
  };
}

function assertBunnyCredentials(overrideLibraryId?: string): BunnyConfigState & { libraryId: string } {
  const cfg = getBunnyConfig();
  const libraryId = (overrideLibraryId || cfg.libraryId).trim();
  if (!libraryId || !cfg.apiKey) {
    throw new BunnyStreamApiError(
      "Bunny Stream server credentials (BUNNY_STREAM_LIBRARY_ID and BUNNY_STREAM_API_KEY) are not configured.",
      503,
      "BUNNY_NOT_CONFIGURED",
    );
  }
  return { ...cfg, libraryId };
}

export function mapBunnyStatusToInternal(
  bunnyStatus: number,
  encodeProgress = 0,
  availableResolutions?: string | null,
): CourseVideoProcessingStatus {
  // Official Bunny Stream Video Status Codes:
  // 0 = Queued, 1 = Processing, 2 = Encoding, 3 = Finished, 4 = ResolutionFinished, 5 = Failed
  // Note: Bunny often reports status=4 with encodeProgress=100 & availableResolutions once all encodes are playable.
  if (bunnyStatus === 3 || (bunnyStatus === 4 && encodeProgress >= 100 && Boolean(availableResolutions))) {
    return "ready";
  }
  switch (bunnyStatus) {
    case 5:
      return "failed";
    case 0:
    case 1:
    case 2:
    case 4:
      return "processing";
    default:
      return "processing";
  }
}

export function buildBunnyThumbnailUrl(
  videoId: string,
  thumbnailFileName?: string | null,
  cdnHostname?: string | null,
): string | null {
  const host = (cdnHostname || getBunnyConfig().cdnHostname || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  if (!host || !videoId) return null;
  const file = (thumbnailFileName || "thumbnail.jpg").replace(/^\/+/, "");
  return `https://${host}/${encodeURIComponent(videoId)}/${file}`;
}

export function buildBaseBunnyEmbedUrl(libraryId: string, videoId: string): string {
  return `${BUNNY_EMBED_BASE}/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}`;
}

async function bunnyFetch<T>(
  path: string,
  init: RequestInit & { libraryId?: string } = {},
  attempt = 0,
): Promise<T> {
  const cfg = assertBunnyCredentials(init.libraryId);
  const headers = new Headers(init.headers);
  headers.set("AccessKey", cfg.apiKey);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${BUNNY_STREAM_API_BASE}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      return bunnyFetch<T>(path, init, attempt + 1);
    }
    throw new BunnyStreamApiError(
      err instanceof Error ? `Network error talking to Bunny Stream: ${err.message}` : "Network error talking to Bunny Stream.",
      502,
      "BUNNY_NETWORK_ERROR",
    );
  }

  if ((response.status === 429 || response.status >= 500) && attempt < 2) {
    const retryAfterSec = Number(response.headers.get("retry-after") || "0");
    const delayMs = retryAfterSec > 0 ? Math.min(retryAfterSec * 1000, 4000) : 500 * (attempt + 1);
    await new Promise((r) => setTimeout(r, delayMs));
    return bunnyFetch<T>(path, init, attempt + 1);
  }

  const rawText = await response.text();
  let parsed: Record<string, unknown> | null = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const apiMessage =
      (parsed?.Message as string | undefined) ||
      (parsed?.message as string | undefined) ||
      `Bunny Stream returned HTTP ${response.status}`;
    throw new BunnyStreamApiError(apiMessage, response.status, "BUNNY_API_ERROR");
  }

  return (parsed ?? {}) as T;
}

export async function listCollections(libraryId?: string): Promise<Array<{ guid: string; name: string }>> {
  const cfg = assertBunnyCredentials(libraryId);
  const data = await bunnyFetch<{ items?: Array<{ guid: string; name: string }> }>(
    `/library/${encodeURIComponent(cfg.libraryId)}/collections?page=1&itemsPerPage=100`,
    { method: "GET", libraryId: cfg.libraryId },
  );
  return Array.isArray(data.items) ? data.items : [];
}

export async function createCollection(name: string, libraryId?: string): Promise<{ guid: string; name: string }> {
  const cfg = assertBunnyCredentials(libraryId);
  const data = await bunnyFetch<{ guid: string; name: string }>(
    `/library/${encodeURIComponent(cfg.libraryId)}/collections`,
    {
      method: "POST",
      libraryId: cfg.libraryId,
      body: JSON.stringify({ name: name.slice(0, 180) }),
    },
  );
  if (!data.guid) {
    throw new BunnyStreamApiError("Bunny Stream failed to return a collection GUID.", 502);
  }
  return data;
}

export async function ensureCourseCollection(collectionName: string, libraryId?: string): Promise<string | null> {
  const cleaned = collectionName.trim().slice(0, 180);
  if (!cleaned) return null;
  try {
    const existing = await listCollections(libraryId);
    const match = existing.find((c) => c.name.trim().toLowerCase() === cleaned.toLowerCase());
    if (match) return match.guid;
    const created = await createCollection(cleaned, libraryId);
    return created.guid;
  } catch {
    // Non-fatal: videos still upload cleanly into the library root if collection lookup fails
    return null;
  }
}

export async function createVideo(params: {
  title: string;
  collectionId?: string | null;
  libraryId?: string;
}): Promise<{ guid: string; libraryId: string; title: string; collectionId: string | null }> {
  const cfg = assertBunnyCredentials(params.libraryId);
  const body: Record<string, unknown> = {
    title: params.title.trim().slice(0, 200) || "Untitled Lesson Video",
  };
  if (params.collectionId) {
    body.collectionId = params.collectionId;
  }

  const data = await bunnyFetch<{
    guid?: string;
    videoLibraryId?: number;
    title?: string;
    collectionId?: string | null;
  }>(`/library/${encodeURIComponent(cfg.libraryId)}/videos`, {
    method: "POST",
    libraryId: cfg.libraryId,
    body: JSON.stringify(body),
  });

  if (!data.guid) {
    throw new BunnyStreamApiError("Bunny Stream did not return a video GUID.", 502);
  }

  return {
    guid: data.guid,
    libraryId: String(data.videoLibraryId ?? cfg.libraryId),
    title: data.title || params.title,
    collectionId: data.collectionId ?? params.collectionId ?? null,
  };
}

/**
 * Generates direct TUS upload credentials without exposing BUNNY_STREAM_API_KEY.
 * Signature spec (official Bunny Stream TUS):
 *   sha256_hex(library_id + api_key + expiration_time + video_id)
 */
export function generateUploadAuthorization(params: {
  videoId: string;
  title: string;
  filetype: string;
  collectionId?: string | null;
  libraryId?: string;
  expiresInSeconds?: number;
}): BunnyUploadAuthorization {
  const cfg = assertBunnyCredentials(params.libraryId);
  const ttl = Math.max(300, Math.min(86_400, Math.floor(params.expiresInSeconds ?? 3600)));
  const expirationTime = Math.floor(Date.now() / 1000) + ttl;

  const signature = createHash("sha256")
    .update(`${cfg.libraryId}${cfg.apiKey}${expirationTime}${params.videoId}`)
    .digest("hex");

  return {
    endpoint: BUNNY_STREAM_TUS_ENDPOINT,
    libraryId: cfg.libraryId,
    videoId: params.videoId,
    collectionId: params.collectionId ?? null,
    expirationTime,
    signature,
    metadata: {
      filetype: params.filetype || "video/mp4",
      title: params.title,
      ...(params.collectionId ? { collection: params.collectionId } : {}),
    },
  };
}

export async function getVideoDetails(videoId: string, libraryId?: string): Promise<BunnyVideoDetails> {
  const cfg = assertBunnyCredentials(libraryId);
  const raw = await bunnyFetch<Record<string, unknown>>(
    `/library/${encodeURIComponent(cfg.libraryId)}/videos/${encodeURIComponent(videoId)}`,
    { method: "GET", libraryId: cfg.libraryId },
  );

  const guid = String(raw.guid || videoId);
  const bunnyStatus = Number(raw.status ?? 0);
  const thumbFile = raw.thumbnailFileName ? String(raw.thumbnailFileName) : null;
  const availableResolutions = raw.availableResolutions ? String(raw.availableResolutions) : null;
  const encodeProgress = Math.max(
    0,
    Math.min(100, Number(raw.encodeProgress ?? (bunnyStatus === 3 ? 100 : 0))),
  );
  const directThumbUrl = raw.thumbnailUrl ? String(raw.thumbnailUrl) : null;

  return {
    guid,
    videoLibraryId: Number(raw.videoLibraryId ?? cfg.libraryId),
    collectionId: raw.collectionId ? String(raw.collectionId) : null,
    title: String(raw.title || ""),
    status: bunnyStatus,
    processingStatus: mapBunnyStatusToInternal(bunnyStatus, encodeProgress, availableResolutions),
    encodeProgress,
    length: Math.max(0, Math.round(Number(raw.length ?? 0))),
    storageSize: Math.max(0, Number(raw.storageSize ?? 0)),
    thumbnailFileName: thumbFile,
    thumbnailUrl: directThumbUrl || buildBunnyThumbnailUrl(guid, thumbFile, cfg.cdnHostname),
    playbackUrl: buildBaseBunnyEmbedUrl(cfg.libraryId, guid),
    availableResolutions,
    dateUploaded: raw.dateUploaded ? String(raw.dateUploaded) : null,
  };
}

export async function getVideoStatus(videoId: string, libraryId?: string) {
  const details = await getVideoDetails(videoId, libraryId);
  return {
    videoId: details.guid,
    bunnyStatus: details.status,
    processingStatus: details.processingStatus,
    encodeProgress: details.encodeProgress,
    durationSeconds: details.length,
    storageSizeBytes: details.storageSize,
    thumbnailUrl: details.thumbnailUrl,
    playbackUrl: details.playbackUrl,
  };
}

export async function updateVideoMetadata(
  videoId: string,
  params: { title?: string; collectionId?: string | null },
  libraryId?: string,
) {
  const cfg = assertBunnyCredentials(libraryId);
  const body: Record<string, unknown> = {};
  if (params.title !== undefined) body.title = params.title.trim().slice(0, 200);
  if (params.collectionId !== undefined) body.collectionId = params.collectionId;

  return bunnyFetch<Record<string, unknown>>(
    `/library/${encodeURIComponent(cfg.libraryId)}/videos/${encodeURIComponent(videoId)}`,
    {
      method: "POST",
      libraryId: cfg.libraryId,
      body: JSON.stringify(body),
    },
  );
}

export async function deleteVideo(
  videoId: string,
  libraryId?: string,
): Promise<{ deleted: boolean; alreadyMissing: boolean }> {
  const cfg = assertBunnyCredentials(libraryId);
  try {
    await bunnyFetch<Record<string, unknown>>(
      `/library/${encodeURIComponent(cfg.libraryId)}/videos/${encodeURIComponent(videoId)}`,
      { method: "DELETE", libraryId: cfg.libraryId },
    );
    return { deleted: true, alreadyMissing: false };
  } catch (err) {
    if (err instanceof BunnyStreamApiError && err.status === 404) {
      return { deleted: true, alreadyMissing: true };
    }
    throw err;
  }
}

/**
 * Verifies official Bunny Stream Webhook signature:
 *   Header: X-BunnyStream-Signature (lowercase hex HMAC-SHA256)
 *   Secret: Video Library Read-Only API Key (BUNNY_STREAM_WEBHOOK_SECRET)
 */
export function verifyBunnyWebhookSignature(
  rawBody: Buffer,
  signatureHeader: string | null,
  signatureVersion?: string | null,
): { valid: boolean; reason?: string } {
  const secret = getBunnyConfig().webhookSecret;
  if (!secret) {
    return { valid: false, reason: "BUNNY_STREAM_WEBHOOK_SECRET is not configured on the server." };
  }
  if (signatureVersion && signatureVersion.toLowerCase() !== "v1") {
    return { valid: false, reason: "Unsupported X-BunnyStream-Signature-Version." };
  }
  if (!signatureHeader || !/^[a-f0-9]{64}$/i.test(signatureHeader.trim())) {
    return { valid: false, reason: "Missing or malformed X-BunnyStream-Signature header." };
  }

  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const actualBuf = Buffer.from(signatureHeader.trim().toLowerCase(), "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");

  if (actualBuf.length !== expectedBuf.length) {
    return { valid: false, reason: "Signature length mismatch." };
  }

  const matches = timingSafeEqual(actualBuf, expectedBuf);
  return matches ? { valid: true } : { valid: false, reason: "Invalid webhook HMAC signature." };
}
