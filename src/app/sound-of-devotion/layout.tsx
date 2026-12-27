import type { ReactNode } from "react";
import { CourseOfferProvider } from "@/hooks/useCourseOffer";
import { isCourseOfferActive } from "@/lib/coursePricing";

// Built again at most every five minutes, so the prices in the page source change when the offer ends.
export const revalidate = 300;

export default function SoundOfDevotionLayout({ children }: { children: ReactNode }) {
  return <CourseOfferProvider active={isCourseOfferActive()}>{children}</CourseOfferProvider>;
}
