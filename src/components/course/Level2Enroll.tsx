"use client";

import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { OpeningDay } from "@/components/course/OpeningNote";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { hasInstallments } from "@/lib/installments";

const BUTTON = "inline-flex min-h-14 w-full cursor-pointer items-center justify-center px-7 text-xs uppercase tracking-[.18em] transition-colors disabled:cursor-wait disabled:opacity-60";

/** Straight on to payment for one of the two options of Level 2, all at once or in monthly installments. */
export function Level2Enroll({ courseId = LEVEL_2_ID, dark = true }: { courseId?: string; dark?: boolean }) {
  // Both buttons stand on one page: an address with ?enroll=1 continues with the option that includes the lessons.
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(courseId, { fromAddress: courseId === LEVEL_2_ID });
  return (
    <>
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}
      <div className="space-y-3">
        <button type="button" onClick={() => void enroll()} disabled={checking} className={`${BUTTON} ${dark ? "bg-[#efd09a] text-forest hover:bg-ivory" : "bg-[#1b4648] text-ivory hover:bg-forest"}`}>
          {checking ? "One moment…" : "Register now"}
        </button>
        {hasInstallments(courseId) && (
          <button type="button" onClick={() => void enroll(true)} disabled={checking} className={`${BUTTON} border ${dark ? "border-[#efd09a]/60 text-[#efd09a] hover:bg-white/10" : "border-[#1b4648] text-[#1b4648] hover:bg-white/60"}`}>
            Pay in installments
          </button>
        )}
        <OpeningDay courseId={courseId} className={`text-center text-base ${dark ? "text-ivory/90" : "text-charcoal/75"}`} />
      </div>
    </>
  );
}
