import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { COURSE_META } from "@/data/courseData";

export function CourseHero({ lessonsUrl }: { lessonsUrl: string }) {
  return (
    <section className="px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:px-10">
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
            108 Harmonium Course
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-charcoal/80 sm:text-lg">
            Learn the harmonium from the very beginning, and sing your first kirtans.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-charcoal/15 py-3 text-sm text-charcoal/75">
            <span className="font-medium text-charcoal">{COURSE_META.priceDisplay}</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalModules} modules</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>{COURSE_META.totalLessons} lessons</span>
            <span aria-hidden="true" className="text-charcoal/35">·</span>
            <span>Lifetime access</span>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href={lessonsUrl}
              className="inline-flex min-h-12 items-center justify-center gap-2 bg-forest px-6 py-3 text-sm font-medium text-ivory transition-colors hover:bg-[#405e50] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              Start Learning
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link href="/student" prefetch={false} className="inline-flex min-h-12 items-center px-2 text-sm font-medium text-charcoal underline underline-offset-4 hover:text-[#8e5239]">
              Already enrolled? Your lessons
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
