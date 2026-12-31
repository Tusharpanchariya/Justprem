"use client";

import { useLivePrices } from "@/hooks/useLivePrices";
import { LEVEL_2_OPENS_AT } from "@/lib/coursePricing";

/** The opening day of Level 2, until it has come. */
export function OpeningNote({ className = "" }: { className?: string }) {
  const { now } = useLivePrices();
  return <p className={className}>{now < Date.parse(LEVEL_2_OPENS_AT) ? "Registration open · Opens on 5 January" : "Registration open"}</p>;
}
