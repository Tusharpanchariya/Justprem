export type MusicLink = { url: string; title: string; image: string | null };

/** The clean address of a YouTube or Spotify link, or null for any other address. */
export function readMusicLink(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? `https://www.youtube.com/watch?v=${encodeURIComponent(id)}` : null;
  }
  if (host === "youtube.com") {
    const list = url.searchParams.get("list");
    const id = url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
    if (id) return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
    return url.pathname === "/playlist" && list ? `https://www.youtube.com/playlist?list=${encodeURIComponent(list)}` : null;
  }
  if (host === "open.spotify.com") {
    const path = url.pathname.replace(/^\/intl-[a-z-]+/i, "");
    return /^\/(track|album|playlist|artist|episode|show)\/[A-Za-z0-9]+\/?$/.test(path) ? `https://open.spotify.com${path}` : null;
  }
  return null;
}

/** Title and picture from YouTube or Spotify. The music itself is never copied. */
export async function describeMusicLink(url: string): Promise<MusicLink> {
  const youtube = url.startsWith("https://www.youtube.com/");
  const service = youtube ? "https://www.youtube.com/oembed?format=json&url=" : "https://open.spotify.com/oembed?url=";
  try {
    const response = await fetch(service + encodeURIComponent(url), { signal: AbortSignal.timeout(5000), redirect: "error" });
    if (response.ok) {
      const data = (await response.json()) as { title?: unknown; thumbnail_url?: unknown };
      const image = typeof data.thumbnail_url === "string" && data.thumbnail_url.startsWith("https://") ? data.thumbnail_url.slice(0, 1000) : null;
      if (typeof data.title === "string" && data.title.trim()) return { url, title: data.title.trim().slice(0, 300), image };
    }
  } catch {
    // The link still works without its picture.
  }
  return { url, title: youtube ? "YouTube link" : "Spotify link", image: null };
}
