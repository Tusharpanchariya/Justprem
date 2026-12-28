"use client";

import Image from "next/image";
import { INSTRUCTORS } from "@/data/courseData";
import { BookOffer } from "@/components/course/BookOffer";
import { CourseHero } from "@/components/course/CourseHero";
import { CourseReviews, type CourseReview } from "@/components/course/CourseReviews";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";
import { CourseFAQ } from "@/components/course/CourseFAQ";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { COURSE_INTEREST_DETAILS, isCourseComingSoon } from "@/lib/courseAvailability";
import { LEVEL_1_ID } from "@/lib/coursePricing";

/** Lesson one, free, beside the whole course. Its locked lessons lead back here with ?enroll=1. */
const LESSONS_URL = "/sound-of-devotion/recorded-foundation/watch";

type Props = { family: number | null; reviews: CourseReview[] };

function RecordedFoundationPage({ family, reviews }: Props) {
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(LEVEL_1_ID);

  return (
    <div className="bg-ivory text-charcoal min-h-screen selection:bg-[#d9b29c] selection:text-forest">
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}

      {/* Hero Section */}
      <CourseHero family={family} lessonsUrl={LESSONS_URL} isOpening={checking} onEnroll={() => void enroll()} />

      <div className="mx-auto max-w-4xl space-y-16 px-4 pb-20 pt-6 sm:px-6">
        <CourseCurriculumAccordion
          freeLessonUrl={LESSONS_URL}
          isOpening={checking}
          onSelectLockedLesson={() => void enroll()}
        />

        <BookOffer />

        <section id="instructors">
          <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Your teachers</h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            {INSTRUCTORS.map((teacher) => (
              <div key={teacher.name} className="flex items-center gap-5">
                <Image src={teacher.image} alt={teacher.name} width={112} height={140} className="h-[140px] w-28 shrink-0 object-cover" />
                <div>
                  <h3 className="font-serif text-2xl text-charcoal">{teacher.name}</h3>
                  <p className="mt-1 text-base leading-6 text-charcoal/75">{teacher.credentials[0]}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <CourseReviews reviews={reviews} />

        <CourseFAQ />
      </div>

    </div>
  );
}

export function CoursePage(props: Props) {
  if (isCourseComingSoon(LEVEL_1_ID)) {
    return <CourseInterestRegistration courseId={LEVEL_1_ID} courseTitle={COURSE_INTEREST_DETAILS[LEVEL_1_ID].title} />;
  }
  return <RecordedFoundationPage {...props} />;
}
