"use client";

import { useCoursePrice } from "@/hooks/useLivePrices";
import { formatEUR } from "@/lib/coursePricing";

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
  const { mainPriceEUR, priceEUR, offerActive } = useCoursePrice(courseId);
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
  return <>{formatEUR(useCoursePrice(courseId).priceEUR)}</>;
}

/** "Half price until 10 January", or nothing after the offer. */
export function CourseOfferNote({ courseId, className = "" }: { courseId: string; className?: string }) {
  const { offerActive, offerPriceEUR, mainPriceEUR, endsLabel } = useCoursePrice(courseId);
  if (!offerActive) return null;
  return <p className={className}>{offerPriceEUR * 2 === mainPriceEUR ? "Half price" : "Special price"}{endsLabel && ` until ${endsLabel}`}</p>;
}

/** " until 10 January" inside a sentence, or nothing after the offer. */
export function CourseOfferUntil({ courseId }: { courseId: string }) {
  const { offerActive, endsLabel } = useCoursePrice(courseId);
  return offerActive && endsLabel ? <> until {endsLabel}</> : null;
}
