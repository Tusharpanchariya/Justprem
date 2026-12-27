"use client";

import { useRef, useState } from "react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowLeft, Play } from "lucide-react";
import { COURSE_MODULES } from "@/data/courseData";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";

const COURSE_URL = "/sound-of-devotion/recorded-foundation";
const LESSON = COURSE_MODULES[0].lessons[0];
const POSTER = getImageProps({ src: "/course_images/108-harmonium-course-poster.jpg", alt: "", width: 960, height: 540 }).props.src;

export default function WatchPage() {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"idle" | "started" | "failed">("idle");

  const play = () => {
    if (state === "failed") video.current?.load();
    setState("started");
    // A refused or failed start is shown by onError; the controls stay available either way.
    video.current?.play().catch(() => {});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-28 text-charcoal sm:px-6 lg:px-10">
      <Link href={COURSE_URL} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:text-[#8e5239]">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" />
        108 Harmonium Course
      </Link>

      <div className="mt-3 grid items-start gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div>
          <div className="relative aspect-video bg-forest">
            <video
              ref={video}
              src="/api/free-lesson"
              poster={POSTER}
              preload="none"
              playsInline
              controls={state === "started"}
              controlsList="nodownload"
              onContextMenu={(event) => event.preventDefault()}
              onError={() => setState("failed")}
              aria-label={LESSON.title}
              className="h-full w-full object-cover"
            />
            {state !== "started" && (
              <button
                type="button"
                onClick={play}
                aria-label={`Play ${LESSON.title}`}
                className="group absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-4 bg-forest/20 transition-colors hover:bg-forest/30"
              >
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ivory text-forest transition-transform group-hover:scale-105">
                  <Play aria-hidden="true" className="ml-1 h-7 w-7 fill-current" />
                </span>
                {state === "failed" && (
                  <span role="alert" className="bg-ivory px-4 py-2 text-base text-charcoal">
                    The video did not load. Tap to try again.
                  </span>
                )}
              </button>
            )}
          </div>

          <p className="mt-6 text-sm text-[#8e5239]">Free lesson, {LESSON.duration}</p>
          <h1 className="mt-1 font-serif text-4xl leading-tight sm:text-5xl">{LESSON.title}</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-charcoal/80">{LESSON.description}</p>
          <Link href="/practice-studio" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-[#8e5239]">
            Open the Practice Studio
          </Link>
        </div>

        <CourseCurriculumAccordion
          freeLessonUrl={`${COURSE_URL}/watch`}
          isOpening={false}
          onSelectLockedLesson={() => window.location.assign(`${COURSE_URL}?enroll=1`)}
        />
      </div>
    </div>
  );
}
