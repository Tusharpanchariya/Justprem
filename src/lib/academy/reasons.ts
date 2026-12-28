import type { AccessSource } from "@/lib/academy/access";

/** Why the team opens a course by hand, and how the student then shows in the list. */
export const ACCESS_REASONS: Record<string, { label: string; source: AccessSource }> = {
  harmonium: { label: "Bought a harmonium", source: "harmonium" },
  transfer: { label: "Paid by bank transfer", source: "paid" },
  outside: { label: "Paid outside the website", source: "paid" },
  gift: { label: "A gift from us", source: "team" },
  other: { label: "Another reason", source: "team" },
};

export const SOURCE_LABELS: Record<AccessSource, string> = { paid: "Paid", harmonium: "Harmonium", code: "Code", team: "Added by us" };
