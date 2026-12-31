"use client";

import Image from "next/image";
import { INSTRUCTORS } from "@/data/courseData";
import { BookOffer } from "@/components/course/BookOffer";
import { CourseHero } from "@/components/course/CourseHero";
import { CourseReviews, type CourseReview } from "@/components/course/CourseReviews";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";
import { CourseFAQ } from "@/components/course/CourseFAQ";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { TeacherBio } from "@/components/course/TeacherBio";
import { EnrollmentNotice } from "@/components/course/EnrollmentNotice";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { LiveLessons } from "@/components/course/LiveLessons";
import { useCourseEnrollment } from "@/hooks/useCourseEnrollment";
import { COURSE_INTEREST_DETAILS, isCourseComingSoon } from "@/lib/courseAvailability";
import { LEVEL_1_ID } from "@/lib/coursePricing";

/** Lesson one, free, beside the whole course. Its locked lessons lead back here with ?enroll=1. */
const LESSONS_URL = "/sound-of-devotion/recorded-foundation/watch";

type Props = { reviews: CourseReview[] };

function RecordedFoundationPage({ reviews }: Props) {
  const { enroll, checking, notice, clearNotice } = useCourseEnrollment(LEVEL_1_ID);

  return (
    <div className="bg-ivory text-charcoal min-h-screen selection:bg-[#d9b29c] selection:text-forest">
      {notice && <EnrollmentNotice message={notice} onDismiss={clearNotice} />}

      {/* Hero Section */}
      <CourseHero lessonsUrl={LESSONS_URL} isOpening={checking} onEnroll={() => void enroll()} />

      <div className="mx-auto max-w-4xl space-y-16 px-4 pb-20 pt-6 sm:px-6">
        <CourseCurriculumAccordion
          freeLessonUrl={LESSONS_URL}
          isOpening={checking}
          onSelectLockedLesson={() => void enroll()}
        />

        {LIVE_LESSONS_ENABLED && <LiveLessons />}

        <BookOffer />

        <section id="instructors">
          <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Your teachers</h2>
          <div className="mt-6 space-y-12">
            {INSTRUCTORS.map((teacher) => (
              <div key={teacher.name} className="grid gap-5 sm:grid-cols-[176px_1fr] sm:gap-8">
                <Image src={teacher.image} alt={teacher.name} width={176} height={220} className="h-[220px] w-44 object-cover" />
                <div>
                  <h3 className="font-serif text-2xl text-charcoal">{teacher.name}</h3>
                  <p className="mt-1 text-base leading-6 text-charcoal/75">{teacher.credentials[0]}</p>
                  <TeacherBio teacher={teacher} className="mt-4 text-base leading-7 text-charcoal/75" />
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
