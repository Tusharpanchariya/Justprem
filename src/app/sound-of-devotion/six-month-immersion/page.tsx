import type { Metadata } from "next";
import { LevelThreePrice } from "@/components/course/CoursePrice";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { COURSE_INTEREST_DETAILS } from "@/lib/courseAvailability";
import { SIX_MONTH_ID } from "@/lib/coursePricing";

const { title } = COURSE_INTEREST_DETAILS[SIX_MONTH_ID];
const paragraphs = [
  "Some things cannot be taught to a crowd. So for six months we sit together as a small circle: a few students, their teachers and the harmonium between us.",
  "You sing, we listen. We correct, you try again. Slowly the practice stops being something you do, and becomes something you live.",
  "Ask for your place and we write to you personally. We tell you when the next circle begins, answer your questions and agree on the way of paying that suits you.",
];

export const metadata: Metadata = { title: `${title} | JustPrem`, description: paragraphs[0] };

/** People ask for a place here. Nothing on this page can be paid: the team writes back first. */
export default function SixMonthImmersionPage() {
  return (
    <CourseInterestRegistration
      courseId={SIX_MONTH_ID}
      courseTitle={title}
      circle={{
        eyebrow: "Sound of Devotion · Level 3",
        title: "A small circle.",
        titleEnd: "Six months.",
        paragraphs,
        facts: ["A small group", "20 live sessions", "Six months together", <><LevelThreePrice />, installments available</>],
        formTitle: "Ask for your place",
        button: "Ask for my place",
        thanks: "We will write to you personally about the next circle, the free places and paying in installments. There is nothing to pay now.",
      }}
    />
  );
}
