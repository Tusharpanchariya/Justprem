"use client";

import { useLivePrices } from "@/hooks/useLivePrices";
import { LEVEL_2_OPENS_TEXT, level2IsLive } from "@/lib/coursePricing";

/** Level 2: register now, and the day it goes live. After that day only that the registration is open. */
export function OpeningNote({ className = "" }: { className?: string }) {
  const { now } = useLivePrices();
  return <p className={className}>{level2IsLive(now) ? "Registration open" : `Register now. ${LEVEL_2_OPENS_TEXT}`}</p>;
}

/** Only the day, beside a button or in an order. Nothing once the course is live. */
export function OpeningDay({ className = "" }: { className?: string }) {
  const { now } = useLivePrices();
  return level2IsLive(now) ? null : <p className={className}>{LEVEL_2_OPENS_TEXT}</p>;
}
