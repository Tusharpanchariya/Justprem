import { unstable_cache } from "next/cache";

/** The retreats of justprem.in. The team changes them in the panel or in the admin of justprem.in, never here. */
const SITE = "https://www.justprem.in";
const STATES = ["open", "full", "coming_soon"] as const;

export type Retreat = {
  id: string;
  title: string;
  place: string | null;
  summary: string | null;
  starts_on: string | null;
  ends_on: string | null;
  price_eur: number | null;
  early_price_eur: number | null;
  early_until: string | null;
  status: (typeof STATES)[number];
  image_url: string | null;
  page_url: string | null;
};

// Read with the public key, so only what visitors of justprem.in may see can come here.
async function askDatabase(): Promise<Retreat[]> {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wpaqbwnvblvweclqsnld.supabase.co").replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_SLzLB2L4n987JeFEe__W3g_4hShzhxq";
  const columns = "id,title,place,summary,starts_on,ends_on,price_eur,early_price_eur,early_until,status,image_url,page_url";
  const answer = await fetch(`${url}/rest/v1/retreats?select=${columns}&status=in.(${STATES.join(",")})&order=sort_order`, { headers: { apikey: key }, signal: AbortSignal.timeout(8000) });
  if (!answer.ok) throw new Error(`Retreats ${answer.status}`);
  return answer.json();
}
// Throws when the database does not answer, so that the last good list stays in use.
const remembered = unstable_cache(askDatabase, ["jp-retreats-v1"], { revalidate: 60 });

export async function getRetreats(): Promise<Retreat[]> {
  try {
    return await remembered();
  } catch (error) {
    console.error("The retreats could not be read:", error);
    return [];
  }
}

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
const onSite = (path: string) => (path.startsWith("/") ? SITE + path : path);

export const isOver = (retreat: Retreat) => Boolean(retreat.ends_on && retreat.ends_on < today());
export const hasEarlyPrice = (retreat: Retreat) => retreat.early_price_eur !== null && Boolean(retreat.early_until && retreat.early_until >= today());
export const retreatLink = (retreat: Retreat) => onSite(retreat.page_url || "/retreats/");
export const retreatImage = (retreat: Retreat) => {
  const url = retreat.image_url && onSite(retreat.image_url);
  return url && (url.startsWith(`${SITE}/jp/`) || /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//.test(url)) ? url : null;
};
