"use client";

import { CourseAmount } from "@/components/course/CoursePrice";
import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { LEVEL_2_ID } from "@/lib/coursePricing";

const BUTTON = "inline-flex min-h-14 w-full cursor-pointer items-center justify-center px-7 text-xs uppercase tracking-[.18em] transition-colors disabled:cursor-wait disabled:opacity-60";

/** Straight on to payment, all at once or in installments. */
export function Level2Enroll() {
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(LEVEL_2_ID);
  return (
    <>
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}
      <div className="space-y-3">
        <button type="button" onClick={() => void enroll()} disabled={checking} className={`${BUTTON} bg-[#efd09a] text-forest hover:bg-ivory`}>
          {checking ? "One moment…" : <>Register now ·&nbsp;<CourseAmount courseId={LEVEL_2_ID} /></>}
        </button>
        <button type="button" onClick={() => void enroll(true)} disabled={checking} className={`${BUTTON} border border-[#efd09a]/60 text-[#efd09a] hover:bg-white/10`}>
          Pay in installments
        </button>
      </div>
    </>
  );
}
