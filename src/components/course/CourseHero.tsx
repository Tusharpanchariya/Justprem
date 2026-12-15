import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { COURSE_META } from "@/data/courseData";

interface CourseHeroProps {
  onEnrollClick: () => void;
  isStarting?: boolean;
}

export function CourseHero({ onEnrollClick, isStarting = false }: CourseHeroProps) {
  return (
    <section className="px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10 lg:px-10 lg:pb-20">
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
          <p className="mb-4 text-[11px] font-medium uppercase tracking-[0.2em] text-[#8e5239] sm:text-xs">
            JustPrem Academy <span className="px-1.5 text-charcoal/35">/</span> Level 1
          </p>
          <h1 className="font-serif text-[clamp(2.5rem,4.5vw,4.25rem)] leading-[0.98] tracking-[-0.035em] text-charcoal">
            108 Harmonium Course
          </h1>
          <p className="mt-4 font-serif text-xl leading-snug text-forest sm:text-2xl">
            {COURSE_META.title}
          </p>
          <p className="mt-3 max-w-xl text-sm leading-7 text-charcoal/75 sm:text-base">
            {COURSE_META.subtitle}. A welcoming first step into harmonium, voice and devotional music, with no previous musical experience needed.
          </p>

          <p className="mt-5 max-w-xl text-sm leading-6 text-charcoal/85">
            {COURSE_META.headline}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-charcoal/15 py-3 text-xs text-charcoal/70 sm:text-sm">
            <span className="font-medium text-charcoal">{COURSE_META.priceDisplay}</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalModules} modules</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalLessons} lessons</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>Lifetime access</span>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onEnrollClick}
              disabled={isStarting}
              className="inline-flex min-h-12 items-center justify-center gap-2 bg-forest px-6 py-3 text-sm font-medium text-ivory transition-colors hover:bg-[#405e50] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest disabled:cursor-wait disabled:opacity-60"
            >
              {isStarting ? "Opening your course…" : "Start Learning"}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
            <Link
              href="#curriculum"
              className="inline-flex min-h-12 items-center justify-center gap-2 border border-charcoal/25 px-6 py-3 text-sm font-medium text-charcoal transition-colors hover:border-forest hover:text-forest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              <BookOpen aria-hidden="true" className="h-4 w-4" />
              Explore Curriculum
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
