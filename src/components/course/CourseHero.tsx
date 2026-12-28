import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CourseAmount, CourseOfferUntil, CoursePrice } from "@/components/course/CoursePrice";
import { COURSE_META } from "@/data/courseData";
import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";

export function CourseHero({
  family,
  lessonsUrl,
  isOpening,
  onEnroll,
}: {
  family: number | null;
  lessonsUrl: string;
  isOpening: boolean;
  onEnroll: () => void;
}) {
  return (
    <section className="px-4 pb-10 pt-24 sm:px-6 sm:pt-28 lg:px-10">
      <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
        <div className="relative order-1 aspect-video overflow-hidden bg-[#e5e5dc] ring-1 ring-charcoal/10">
          <Image
            src="/course_images/108-harmonium-course-poster.jpg"
            alt="Devotional musicians sharing music in a Himalayan mountain setting"
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 62vw"
            className="object-cover"
          />
        </div>

        <div className="order-2 py-2 lg:py-8">
          <h1 className="font-serif text-[clamp(2.5rem,4.5vw,4.25rem)] leading-[0.98] tracking-[-0.035em] text-charcoal">
            {COURSES[LEVEL_1_ID].name}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-charcoal/80 sm:text-lg">
            {COURSES[LEVEL_1_ID].level} · Learn the harmonium from the very beginning, and sing your first kirtans.
          </p>

          {family && (
            <p className="mt-5 max-w-xl font-serif text-xl leading-8 text-[#8e5239]">
              Around {family} of us are already learning and singing together. Come and join the family.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-charcoal/15 py-3 text-sm text-charcoal/75">
            <span>
              <CoursePrice courseId={LEVEL_1_ID} className="text-lg font-medium text-charcoal" />
              <CourseOfferUntil courseId={LEVEL_1_ID} />
            </span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalModules} modules</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalLessons} lessons</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>Lifetime access</span>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href={lessonsUrl}
              className="inline-flex min-h-12 items-center justify-center gap-2 bg-forest px-6 py-3 text-sm font-medium text-ivory transition-colors hover:bg-[#405e50] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              Start Learning
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={onEnroll}
              disabled={isOpening}
              className="inline-flex min-h-12 cursor-pointer items-center justify-center bg-[#d6864d] px-6 py-3 text-sm font-medium uppercase tracking-wide text-forest transition-colors hover:bg-[#f0b27f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-wait disabled:opacity-60"
            >
              Enrol now ·&nbsp;<CourseAmount courseId={LEVEL_1_ID} />
            </button>
            <Link href="/student" prefetch={false} className="inline-flex min-h-12 items-center px-2 text-sm font-medium text-charcoal underline underline-offset-4 hover:text-[#8e5239]">
              Already enrolled? Your lessons
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
