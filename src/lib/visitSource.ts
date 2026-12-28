export type VisitSource = { source?: string; medium?: string; campaign?: string };

const KEYS = ["source", "medium", "campaign"] as const;
const clean = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 80).replace(/[^\p{L}\p{N} ._-]/gu, "") : "");

/** Only the three known tags, short and plain. Null when there is none. */
export function cleanSource(input: unknown): VisitSource | null {
  const given = (input ?? {}) as Record<string, unknown>;
  const kept = Object.fromEntries(KEYS.map((key) => [key, clean(given[key])]).filter(([, value]) => value));
  return Object.keys(kept).length ? kept : null;
}

// Kept only while the shop stays open in this tab. Nothing is saved on the visitor's device.
let current: VisitSource | null = null;
let fromIndia = false;

/** Reads utm_source, utm_medium, utm_campaign and country=IN from the address of the first page. */
export function rememberVisitSource(search: string) {
  const params = new URLSearchParams(search);
  current = cleanSource(Object.fromEntries(KEYS.map((key) => [key, params.get(`utm_${key}`)]))) ?? current;
  fromIndia ||= params.get("country")?.toUpperCase() === "IN";
}

export const visitSource = () => current;

/** The link said country=IN, as "Pay from India" does. The checkout then starts with India and UPI. */
export const visitFromIndia = () => fromIndia;
