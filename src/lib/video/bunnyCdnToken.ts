import { createHash, createHmac } from "crypto";

const OFFLINE_DOWNLOAD_TTL_SECONDS = 24 * 60 * 60;

/**
 * Signs one Bunny Pull Zone MP4 URL. This key is different from Bunny Stream's
 * embed-view token key and must only be read in a server environment.
 */
export function createOfflineMp4Url(videoId: string) {
  const tokenKey = process.env.BUNNY_STREAM_CDN_TOKEN_KEY?.trim();
  const configuredHost = process.env.BUNNY_STREAM_CDN_HOSTNAME?.trim();
  if (!tokenKey || !configuredHost) return null;

  if (!/^[a-zA-Z0-9-]{10,80}$/.test(videoId)) return null;

  const host = configuredHost.replace(/^https?:\/\//i, "").split("/")[0]?.trim();
  if (!host || !/^[a-zA-Z0-9.-]+$/.test(host)) return null;

  const baseUrl = new URL(`https://${host}`);
  const path = `/${videoId}/play_360p.mp4`;
  const expires = Math.floor(Date.now() / 1000) + OFFLINE_DOWNLOAD_TTL_SECONDS;
  const signature = createHmac("sha256", tokenKey)
    .update(`${path}${expires}`)
    .digest("base64url");

  const url = new URL(path, baseUrl);
  url.searchParams.set("token", `HS256-${signature}`);
  url.searchParams.set("expires", String(expires));
  return url.toString();
}

export function getOfflineProfileScope(userId: string) {
  return createHash("sha256")
    .update(`justprem-offline-profile-v1:${userId}`)
    .digest("hex")
    .slice(0, 32);
}
