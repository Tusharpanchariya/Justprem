"use client";

import { useLivePrices } from "@/hooks/useLivePrices";
import { LEVEL_2_OPENS_TEXT, level2IsLive, level2OpensText } from "@/lib/coursePricing";

/** Level 2: register now, and the day it goes live. After that day only that the registration is open. */
export function OpeningNote({ className = "" }: { className?: string }) {
  const { now } = useLivePrices();
  return <p className={className}>{level2IsLive(now) ? "Registration open" : `Register now. ${LEVEL_2_OPENS_TEXT}`}</p>;
}

/** What starts when for this option, beside a button or in an order. Nothing once the course is live. */
export function OpeningDay({ courseId, className = "" }: { courseId: string; className?: string }) {
  const { now } = useLivePrices();
  return level2IsLive(now) ? null : <p className={className}>{level2OpensText([courseId])}</p>;
}
