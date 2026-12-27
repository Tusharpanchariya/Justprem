import { getImageProps } from "next/image";

const DEFAULT_SUPABASE_URL = "https://wpaqbwnvblvweclqsnld.supabase.co";
export const HARMONIUM_IMAGES_BUCKET = "harmonium-images";

export function getHarmoniumImagesBaseUrl(): string {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, "");
  return `${supabaseUrl}/storage/v1/object/public/${HARMONIUM_IMAGES_BUCKET}`;
}

export function getHarmoniumImageUrl(relativePath: string): string {
  const cleanPath = relativePath.replace(/^\/+/, "").replace(/^harmonium-images\//, "");
  return `${getHarmoniumImagesBaseUrl()}/${cleanPath}`;
}

const LEGACY_PREFIX_REWRITES: Array<[RegExp, string]> = [
  [/^royalerose\//i, "radhaprema/"],
  [/^royal-rose\//i, "radhaprema/"],
  [/^agni\//i, "premagni/"],
];

/**
 * Converts legacy local `/harmonium-images/...` paths (such as items persisted in
 * a visitor's localStorage cart) to their Supabase Storage public CDN URL.
 */
export function normalizeHarmoniumImageUrl(src: string): string {
  if (!src) return src;
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith("/harmonium-images/")) {
    let rel = src.slice("/harmonium-images/".length);
    for (const [pattern, target] of LEGACY_PREFIX_REWRITES) {
      if (pattern.test(rel)) {
        rel = rel.replace(pattern, target);
        break;
      }
    }
    return getHarmoniumImageUrl(rel);
  }
  return src;
}

/** A resized copy for cards and other CSS backgrounds, in place of the full-size original. */
export function getCardImageUrl(src: string) {
  return getImageProps({ src, alt: "", width: 540, height: 540 }).props.src;
}
