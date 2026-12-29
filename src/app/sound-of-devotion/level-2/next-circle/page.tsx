import type { Metadata } from "next";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { COURSE_INTEREST_DETAILS } from "@/lib/courseAvailability";
import { LEVEL_2_ID } from "@/lib/coursePricing";

export const metadata: Metadata = { title: "The next circle of Bhāva · Level 2 | JustPrem" };

/** For people who want Level 2 later. Buying it now stays on the page of the course. */
export default function Level2NextCirclePage() {
  return (
    <CourseInterestRegistration
      courseId={LEVEL_2_ID}
      courseTitle={COURSE_INTEREST_DETAILS[LEVEL_2_ID].title}
      circle={{
        eyebrow: "Sound of Devotion · Level 2",
        title: "Your seat in",
        titleEnd: "the next circle.",
        paragraphs: [
          "Every voice has its own season. If now is not the time, leave us your name and we will call you when the next circle begins.",
          "Until then, keep singing. Even one breath and one Name a day is a practice.",
        ],
        formTitle: "Keep me close",
        button: "Call me for the next circle",
        thanks: "We will write to you personally when the next circle begins. There is nothing to pay now.",
      }}
    />
  );
}
