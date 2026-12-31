import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { CourseOfferNote, CoursePrice, IndiaNote, InstallmentNote } from "@/components/course/CoursePrice";
import { LiveLessons } from "@/components/course/LiveLessons";
import { Level2Enroll } from "@/components/course/Level2Enroll";
import { COURSE_OFFERS } from "@/data/courseOffers";
import { COURSE_INTEREST_DETAILS, isCourseComingSoon } from "@/lib/courseAvailability";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

const course = COURSE_OFFERS[LEVEL_2_ID];

export const metadata: Metadata = { title: `${course.title} · Level 2 | JustPrem`, description: course.description };

export default function SoundOfDevotionLevel2Page() {
  if (isCourseComingSoon(LEVEL_2_ID)) {
    return <CourseInterestRegistration courseId={LEVEL_2_ID} courseTitle={COURSE_INTEREST_DETAILS[LEVEL_2_ID].title} />;
  }
  return (
    <div className="bg-ivory px-6 pb-20 pt-28 text-charcoal selection:bg-[#d9b29c] selection:text-forest md:px-12 md:pb-32 md:pt-36">
      <div className="mx-auto max-w-6xl">
        <Link href="/sound-of-devotion#class-offerings" className="inline-flex min-h-11 items-center text-[11px] uppercase tracking-[.2em] text-charcoal/70 hover:text-[#ad684d]">← Sound of Devotion</Link>

        <div className="mt-6 grid gap-12 md:grid-cols-2 md:items-center md:gap-16">
          <div>
            <p className="text-[10px] uppercase tracking-[.22em] text-[#ad684d] md:text-xs">{course.category}</p>
            <h1 className="mt-6 font-serif text-[clamp(3.5rem,8vw,6rem)] leading-[.9] tracking-[-.04em]">{course.title}</h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-charcoal/75 md:text-lg">{course.description}</p>
            <div className="relative mt-10 aspect-[4/3] overflow-hidden bg-sage">
              <Image src={getHarmoniumImageUrl("mainpage.JPG")} alt="Your teachers with their harmoniums" fill priority sizes="(max-width: 768px) 100vw, 45vw" className="object-cover object-center" />
            </div>
          </div>

          <div className="bg-[#567262] p-8 text-ivory shadow-[12px_12px_0_#e4ddce] md:p-12">
            <p className="font-serif text-5xl text-[#efd09a] md:text-6xl"><CoursePrice courseId={LEVEL_2_ID} oldClassName="text-3xl text-ivory/70" /></p>
            <CourseOfferNote courseId={LEVEL_2_ID} className="mt-3 text-sm text-[#efd09a]" />
            <InstallmentNote className="mt-2 text-sm text-ivory/85" />
            <IndiaNote courseId={LEVEL_2_ID} className="mt-2 text-sm text-ivory/85" />
            <p className="mt-5 inline-flex w-fit items-center border border-[#efd09a]/40 bg-white/10 px-4 py-3 text-[11px] font-bold uppercase tracking-[.16em] text-[#efd09a]">{course.status}</p>
            <ul className="my-8 space-y-3 border-t border-white/20 pt-8 text-base leading-7 text-ivory/90">
              {course.details.map((detail) => <li key={detail}>{detail}</li>)}
            </ul>
            <Level2Enroll />
            <p className="mt-6 text-sm leading-6 text-ivory/85">Is now not your moment? <Link href="/sound-of-devotion/level-2/next-circle" className="underline underline-offset-4 hover:text-[#efd09a]">Let us call you when the next circle begins</Link></p>
          </div>
        </div>

        <div className="mx-auto mt-20 max-w-4xl md:mt-28"><LiveLessons included /></div>
      </div>
    </div>
  );
}
