import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Level1Included } from "@/components/commerce/BundleGifts";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { CourseOfferNote, CoursePrice, IndiaNote } from "@/components/course/CoursePrice";
import { LiveLessons } from "@/components/course/LiveLessons";
import { OpeningNote } from "@/components/course/OpeningNote";
import { Level2Enroll } from "@/components/course/Level2Enroll";
import { COURSE_OFFERS, LEVEL_2_OPTIONS } from "@/data/courseOffers";
import { COURSE_INTEREST_DETAILS, isCourseComingSoon } from "@/lib/courseAvailability";
import { LEVEL_2_ID, LEVEL_2_RECORDED_ID } from "@/lib/coursePricing";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

const course = COURSE_OFFERS[LEVEL_2_ID];
const { recorded, lessons } = LEVEL_2_OPTIONS;

export const metadata: Metadata = { title: `${course.title} · Level 2 | JustPrem`, description: course.description };

export default function SoundOfDevotionLevel2Page() {
  if (isCourseComingSoon(LEVEL_2_ID)) {
    return <CourseInterestRegistration courseId={LEVEL_2_ID} courseTitle={COURSE_INTEREST_DETAILS[LEVEL_2_ID].title} />;
  }
  return (
    <div className="bg-ivory px-6 pb-20 pt-28 text-charcoal selection:bg-[#d9b29c] selection:text-forest md:px-12 md:pb-32 md:pt-36">
      <div className="mx-auto max-w-6xl">
        <Link href="/sound-of-devotion#class-offerings" className="inline-flex min-h-11 items-center text-[11px] uppercase tracking-[.2em] text-charcoal/70 hover:text-[#ad684d]">← Sound of Devotion</Link>

        <div className="mt-6 grid gap-10 md:grid-cols-2 md:items-center md:gap-16">
          <div>
            <p className="text-[10px] uppercase tracking-[.22em] text-[#ad684d] md:text-xs">{course.category}</p>
            <h1 className="mt-6 font-serif text-[clamp(3.5rem,8vw,6rem)] leading-[.9] tracking-[-.04em]">{course.title}</h1>
            <p className="mt-7 max-w-lg text-base leading-7 text-charcoal/75 md:text-lg">Go deeper into the feeling behind the music. Take the recorded course on your own, or with a teacher beside you.</p>
            <OpeningNote className="mt-6 text-lg font-medium text-[#1b4648]" />
          </div>
          <div className="relative aspect-[4/3] overflow-hidden bg-sage">
            <Image src={getHarmoniumImageUrl("mainpage.JPG")} alt="Your teachers with their harmoniums" fill priority sizes="(max-width: 768px) 100vw, 45vw" className="object-cover object-center" />
          </div>
        </div>

        <h2 className="mt-16 font-serif text-3xl md:mt-24 md:text-4xl">Two ways to take Level 2</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section aria-labelledby="level-2-recorded" className="flex flex-col bg-[#f4efe5] p-7 md:p-10">
            <h3 id="level-2-recorded" className="font-serif text-3xl leading-tight">{recorded.title}</h3>
            <p className="mt-3 text-base leading-7 text-charcoal/75">{recorded.description}</p>
            <p className="mt-7 font-serif text-5xl text-[#ad684d] md:text-6xl"><CoursePrice courseId={LEVEL_2_RECORDED_ID} oldClassName="text-3xl text-charcoal/50" /></p>
            <CourseOfferNote courseId={LEVEL_2_RECORDED_ID} className="mt-3 text-sm text-[#1b4648]" />
            <p className="mt-2 text-sm text-charcoal/75">Installments available</p>
            <IndiaNote courseId={LEVEL_2_RECORDED_ID} className="mt-2 text-sm text-charcoal/75" />
            <Level1Included />
            <ul className="my-8 space-y-3 border-t border-charcoal/15 pt-7 text-base leading-7 text-charcoal/80">
              {recorded.details.map((detail) => <li key={detail}>{detail}</li>)}
            </ul>
            <div className="mt-auto"><Level2Enroll courseId={LEVEL_2_RECORDED_ID} dark={false} /></div>
          </section>

          <section aria-labelledby="level-2-lessons" className="flex flex-col jp-glaze p-7 text-ivory md:p-10">
            <h3 id="level-2-lessons" className="font-serif text-3xl leading-tight">{lessons.title}</h3>
            <p className="mt-3 text-base leading-7 text-ivory/90">{lessons.description}</p>
            <p className="mt-7 font-serif text-5xl text-[#efd09a] md:text-6xl"><CoursePrice courseId={LEVEL_2_ID} oldClassName="text-3xl text-ivory/70" /></p>
            <CourseOfferNote courseId={LEVEL_2_ID} className="mt-3 text-sm text-[#efd09a]" />
            <p className="mt-2 text-sm text-ivory/90">Installments available</p>
            <IndiaNote courseId={LEVEL_2_ID} className="mt-2 text-sm text-ivory/90" />
            <Level1Included dark />
            <ul className="my-8 space-y-3 border-t border-white/20 pt-7 text-base leading-7 text-ivory/90">
              {lessons.details.map((detail) => <li key={detail}>{detail}</li>)}
            </ul>
            {!LIVE_LESSONS_ENABLED && <p className="mb-8 text-base leading-7 text-ivory/90">After you register, we write to you, and you find the times of your 4 lessons together with your teacher.</p>}
            <div className="mt-auto"><Level2Enroll /></div>
          </section>
        </div>
        <p className="mt-6 text-base leading-7 text-charcoal/75">Is now not your moment? <Link href="/sound-of-devotion/level-2/next-circle" className="underline underline-offset-4 hover:text-[#ad684d]">Let us call you when the next circle begins</Link></p>

        {LIVE_LESSONS_ENABLED && <div className="mx-auto mt-20 max-w-4xl md:mt-28"><LiveLessons included /></div>}
      </div>
    </div>
  );
}
