"use client";

import { useCoursePrice } from "@/hooks/useLivePrices";
import { formatEUR } from "@/lib/coursePricing";
import { INSTALLMENT_COURSE_ID, installmentsOf } from "@/lib/installments";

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

/** "or 2 monthly installments of €212.50". It changes with the price at the moment the offer ends. */
export function InstallmentNote({ className = "" }: { className?: string }) {
  const parts = installmentsOf(useCoursePrice(INSTALLMENT_COURSE_ID));
  const equal = parts.every((amount) => amount === parts[0]);
  return <p className={className}>or {parts.length} monthly installments of {equal ? formatEUR(parts[0]) : `about ${formatEUR(Math.round(parts[0]))}`}, at no extra cost</p>;
}

/** " until 10 January" inside a sentence, or nothing after the offer. */
export function CourseOfferUntil({ courseId }: { courseId: string }) {
  const { offerActive, endsLabel } = useCoursePrice(courseId);
  return offerActive && endsLabel ? <> until {endsLabel}</> : null;
}
