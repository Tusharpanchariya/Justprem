"use client";

import { CourseAmount } from "@/components/course/CoursePrice";
import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { INSTALLMENT_COURSE_ID } from "@/lib/installments";

const BUTTON = "inline-flex min-h-14 w-full cursor-pointer items-center justify-center px-7 text-xs uppercase tracking-[.18em] transition-colors disabled:cursor-wait disabled:opacity-60";

/** Straight on to payment for one of the two options of Level 2, all at once or, where it is offered, in installments. */
export function Level2Enroll({ courseId = LEVEL_2_ID, dark = true }: { courseId?: string; dark?: boolean }) {
  // Both buttons stand on one page: an address with ?enroll=1 continues with the option that includes the lessons.
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(courseId, { fromAddress: courseId === LEVEL_2_ID });
  return (
    <>
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}
      <div className="space-y-3">
        <button type="button" onClick={() => void enroll()} disabled={checking} className={`${BUTTON} ${dark ? "bg-[#efd09a] text-forest hover:bg-ivory" : "bg-[#567262] text-ivory hover:bg-forest"}`}>
          {checking ? "One moment…" : <>Register now ·&nbsp;<CourseAmount courseId={courseId} /></>}
        </button>
        {courseId === INSTALLMENT_COURSE_ID && (
          <button type="button" onClick={() => void enroll(true)} disabled={checking} className={`${BUTTON} border border-[#efd09a]/60 text-[#efd09a] hover:bg-white/10`}>
            Pay in installments
          </button>
        )}
      </div>
    </>
  );
}
