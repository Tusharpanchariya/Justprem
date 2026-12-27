"use client";

import { CourseAmount } from "@/components/course/CoursePrice";
import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { LEVEL_2_ID } from "@/lib/coursePricing";

/** Sign in or create an account, then pay. */
export function Level2Enroll() {
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(LEVEL_2_ID);
  return (
    <>
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}
      <button
        type="button"
        onClick={() => void enroll()}
        disabled={checking}
        className="inline-flex min-h-14 w-full cursor-pointer items-center justify-center bg-[#efd09a] px-7 text-xs uppercase tracking-[.18em] text-forest transition-colors hover:bg-ivory disabled:cursor-wait disabled:opacity-60 sm:w-auto"
      >
        {checking ? "One moment…" : <>Register now ·&nbsp;<CourseAmount courseId={LEVEL_2_ID} /></>}
      </button>
    </>
  );
}
