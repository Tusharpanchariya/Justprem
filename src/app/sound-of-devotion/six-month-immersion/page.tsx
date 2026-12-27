import type { Metadata } from "next";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { COURSE_INTEREST_DETAILS } from "@/lib/courseAvailability";
import { SIX_MONTH_ID } from "@/lib/coursePricing";

const { title } = COURSE_INTEREST_DETAILS[SIX_MONTH_ID];

export const metadata: Metadata = { title: `${title} | JustPrem` };

/** All places are taken: this page only collects interest, and nothing here can be paid. */
export default function SixMonthImmersionPage() {
  return <CourseInterestRegistration courseId={SIX_MONTH_ID} courseTitle={title} />;
}
