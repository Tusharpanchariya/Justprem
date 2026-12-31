"use client";

import { useCourseMoney, useCoursePrice, useLivePrices } from "@/hooks/useLivePrices";
import { formatMoney } from "@/lib/academy/courseCheckout";
import { LEVEL_2_ID, SIX_MONTH_ID } from "@/lib/coursePricing";
import { INSTALLMENT_CHOICES, installmentsOf, rupeeInstallmentsOf } from "@/lib/installments";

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
  const { money } = useCourseMoney(courseId);
  return (
    <>
      {offerActive && (
        <>
          <s className={oldClassName}>
            <span className="sr-only">Old price </span>
            {money(mainPriceEUR, false)}
          </s>{" "}
        </>
      )}
      <span className={className}>{money(priceEUR, offerActive)}</span>
    </>
  );
}

/** Only the amount to pay, for buttons. */
export function CourseAmount({ courseId }: { courseId: string }) {
  const { money } = useCourseMoney(courseId);
  const { priceEUR, offerActive } = useCoursePrice(courseId);
  return <>{money(priceEUR, offerActive)}</>;
}

/** "Half price until 10 January", or nothing after the offer. */
export function CourseOfferNote({ courseId, className = "" }: { courseId: string; className?: string }) {
  const { offerActive, offerPriceEUR, mainPriceEUR, endsLabel } = useCoursePrice(courseId);
  const { rupees } = useCourseMoney(courseId);
  if (!offerActive) return null;
  return <p className={className}>{rupees || offerPriceEUR * 2 === mainPriceEUR ? "Half price" : "Special price"}{endsLabel && ` until ${endsLabel}`}</p>;
}

/** "or monthly: 2 × €225 or 3 × €150, at no extra cost". It changes with the price at the moment the offer ends. */
export function InstallmentNote({ courseId = LEVEL_2_ID, className = "" }: { courseId?: string; className?: string }) {
  const { priceEUR, offerActive } = useCoursePrice(courseId);
  const { upiINR } = useLivePrices().prices;
  const choices = INSTALLMENT_CHOICES.map((count) => {
    const parts = upiINR ? rupeeInstallmentsOf(upiINR, courseId, offerActive, count) : installmentsOf(priceEUR, count);
    const equal = parts.every((amount) => amount === parts[0]);
    return `${count} × ${equal ? "" : "about "}${formatMoney(equal ? parts[0] : Math.round(parts[0]), upiINR ? "INR" : "EUR")}`;
  });
  return <p className={className}><span>or monthly:</span> <span>{choices[0]}</span> <span>or</span> <span>{choices[1]}</span><span>, at no extra cost</span></p>;
}

/** " until 10 January" inside a sentence, or nothing after the offer. */
export function CourseOfferUntil({ courseId }: { courseId: string }) {
  const { offerActive, endsLabel } = useCoursePrice(courseId);
  return offerActive && endsLabel ? <> until {endsLabel}</> : null;
}

/** Tells a visitor in India how to get the price in rupees. Nothing for everyone else. */
export function IndiaNote({ courseId, className = "" }: { courseId: string; className?: string }) {
  return useCourseMoney(courseId).rupees ? <p className={className}>Our price for India, paid by UPI</p> : null;
}

export function LevelThreePrice() {
  return <>{useCourseMoney(SIX_MONTH_ID).money(2000, false)}</>;
}
