"use client";

import { ENROLL_URL } from "@/lib/coursePricing";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { COURSE_META, COURSE_MODULES } from "@/data/courseData";
import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";
import { PRACTICE_STUDIO_ENABLED } from "@/lib/features";
import { LessonVideo } from "@/components/course/LessonVideo";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";

const COURSE_URL = "/sound-of-devotion/recorded-foundation";
const LESSON = COURSE_MODULES[0].lessons[0];

export default function WatchPage() {
  const router = useRouter();
  const [playing, setPlaying] = useState(false);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-28 text-charcoal sm:px-6 lg:px-10">
      <Link href={COURSE_URL} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-[#8e5239]">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        {COURSES[LEVEL_1_ID].name}
      </Link>

      <div className="mt-3 grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div>
          <LessonVideo
            src="/api/free-lesson"
            lessonId="1.1"
            title={LESSON.title}
            preload="none"
            onPlayingChange={setPlaying}
            endAction={
              <button
                type="button"
                onClick={() => router.push(ENROLL_URL)}
                className="inline-flex min-h-12 cursor-pointer items-center bg-[#d6864d] px-6 text-sm font-medium text-forest transition-colors hover:bg-[#f0b27f]"
              >
                Get all {COURSE_META.totalLessons} lessons
              </button>
            }
          />

          <p className="mt-6 text-sm text-[#8e5239]">Free lesson, {LESSON.duration}</p>
          <h1 className="mt-1 font-serif text-4xl leading-tight sm:text-5xl">{LESSON.title}</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-charcoal/80">{LESSON.description}</p>
          {PRACTICE_STUDIO_ENABLED && (
            <Link href="/practice-studio" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-[#8e5239]">
              Open the Practice Studio
            </Link>
          )}
        </div>

        <CourseCurriculumAccordion
          freeLessonUrl={`${COURSE_URL}/watch`}
          isOpening={false}
          onSelectLockedLesson={() => router.push(ENROLL_URL)}
          current={playing ? "playing" : "open"}
        />
      </div>
    </div>
  );
}
