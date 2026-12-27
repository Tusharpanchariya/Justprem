"use client";

import { useCourseOffer } from "@/hooks/useCourseOffer";
import { COURSE_OFFER, formatEUR, getCoursePrice } from "@/lib/coursePricing";

/** The old price crossed out beside the current one; only the main price once the offer is over. */
export function CoursePrice({
  courseId,
  oldClassName = "opacity-60",
  className = "",
}: {
  courseId: string;
  oldClassName?: string;
  className?: string;
}) {
  const { mainPriceEUR, priceEUR, offerActive } = getCoursePrice(courseId, useCourseOffer());
  return (
    <>
      {offerActive && (
        <>
          <s className={oldClassName}>
            <span className="sr-only">Old price </span>
            {formatEUR(mainPriceEUR)}
          </s>{" "}
        </>
      )}
      <span className={className}>{formatEUR(priceEUR)}</span>
    </>
  );
}

/** Only the amount to pay, for buttons. */
export function CourseAmount({ courseId }: { courseId: string }) {
  return <>{formatEUR(getCoursePrice(courseId, useCourseOffer()).priceEUR)}</>;
}

/** "Half price until 10 January", or nothing after the offer. */
export function CourseOfferNote({ className = "" }: { className?: string }) {
  return useCourseOffer() ? <p className={className}>Half price until {COURSE_OFFER.endsLabel}</p> : null;
}

/** " until 10 January" inside a sentence, or nothing after the offer. */
export function CourseOfferUntil() {
  return useCourseOffer() ? <> until {COURSE_OFFER.endsLabel}</> : null;
}
