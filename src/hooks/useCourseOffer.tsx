"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { COURSE_OFFER, isCourseOfferActive } from "@/lib/coursePricing";

const ServerOffer = createContext<boolean | undefined>(undefined);

/** Hands the browser the same answer the server used, so a prerendered page never mismatches. */
export function CourseOfferProvider({ active, children }: { active: boolean; children: ReactNode }) {
  return <ServerOffer value={active}>{children}</ServerOffer>;
}

/** A page left open changes to the main price at the moment the offer ends. */
function subscribe(onChange: () => void) {
  let timer = 0;
  const wait = () => {
    const left = Date.parse(COURSE_OFFER.endsAt) - Date.now();
    if (left <= 0) return onChange();
    timer = window.setTimeout(wait, Math.min(left, 2 ** 31 - 1));
  };
  if (isCourseOfferActive()) wait();
  return () => window.clearTimeout(timer);
}

export function useCourseOffer() {
  const server = useContext(ServerOffer);
  return useSyncExternalStore(subscribe, () => isCourseOfferActive(), () => server ?? isCourseOfferActive());
}
