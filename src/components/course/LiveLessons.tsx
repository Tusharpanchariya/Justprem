import Image from "next/image";
import Link from "next/link";
import { formatEUR, LIVE_LESSON } from "@/lib/coursePricing";

/** A laptop with a real lesson from the course studio on its screen. */
function Laptop({ alt }: { alt: string }) {
  return (
    <div className="mx-auto w-full max-w-[34rem]">
      <div className="mx-[7%] rounded-t-[1.1rem] border border-b-0 border-white/20 bg-[#070b08] p-[2%] pb-[2.4%]">
        <div className="relative aspect-video overflow-hidden rounded-[.3rem]">
          <Image src="/course_images/live-class.webp" alt={alt} fill sizes="(min-width: 640px) 460px, 86vw" className="object-cover" />
        </div>
      </div>
      <div aria-hidden="true" className="relative h-3 rounded-b-[1.1rem] bg-gradient-to-b from-[#d7dbd3] to-[#8b938a] sm:h-3.5">
        <div className="absolute inset-x-[42%] top-0 h-1 rounded-b-md bg-[#747c73]" />
      </div>
    </div>
  );
}

/** One-to-one lessons, shown inside a course page. Level 1 adds them for a price; Level 2 has them included. */
export function LiveLessons({ included = false }: { included?: boolean }) {
  return (
    <section id="live-lessons" aria-labelledby="live-lessons-title">
      <div className="grid items-center gap-x-10 gap-y-9 bg-[#14281b] px-6 py-10 text-[#ebe6d8] sm:grid-cols-[4fr_5fr] sm:px-10 sm:py-16">
        <div>
          <h2 id="live-lessons-title" className="font-serif text-[2.75rem] uppercase leading-[.98] lg:text-6xl">Live classes</h2>
          <p className="mt-4 text-balance text-lg leading-7">One to one with your teacher, on Zoom</p>
        </div>
        <div className="sm:row-span-2"><Laptop alt="Shoorasena Das teaching at the harmonium" /></div>
        <p className="sm:self-start">
          <span className="block font-serif text-4xl text-[#d59a6c]">{included ? "Included" : formatEUR(LIVE_LESSON.priceEUR)}</span>
          <span className="mt-1 block text-base">{included ? `${LIVE_LESSON.includedInLevel2} lessons, ${LIVE_LESSON.minutes} minutes each` : `₹${LIVE_LESSON.priceINR.toLocaleString("en-IN")} in India, ${LIVE_LESSON.minutes} minutes each`}</span>
        </p>
      </div>
      <p className="mt-6 max-w-2xl text-base leading-7 text-charcoal/80">You choose a time that suits you, meet on Zoom, and afterwards your homework waits in your lessons.</p>
      {!included && <p className="mt-3 text-base leading-7 text-charcoal/80">You can ask for a lesson as soon as you have Level 1.</p>}
    </section>
  );
}

/** The way to the lessons from the student's own course page. */
export function LiveLessonsCard({ included }: { included: boolean }) {
  return (
    <section aria-label="One-to-one lessons" className="grid shrink-0 overflow-hidden bg-[var(--jp-surface)] md:grid-cols-[2fr_3fr]">
      <div className="grid items-center bg-[#14281b] px-4 py-8">
        <Laptop alt="" />
      </div>
      <div className="p-6 sm:p-8">
        <h2 className="font-serif text-2xl leading-tight text-[var(--jp-ink)]">A lesson with your teacher, one to one</h2>
        <p className="mt-3 text-base leading-7 text-[var(--jp-muted)]">
          {included
            ? `Your ${LIVE_LESSON.includedInLevel2} private lessons are included. Choose the time for the next one.`
            : `Choose a time, and your teacher answers you. ${LIVE_LESSON.minutes} minutes on Zoom for ${formatEUR(LIVE_LESSON.priceEUR)}.`}
        </p>
        <Link href="/student/live-classes" className="mt-5 inline-flex min-h-11 items-center bg-[var(--jp-accent)] px-6 text-base font-medium">
          {included ? "Choose a time" : "Ask for a lesson"}
        </Link>
      </div>
    </section>
  );
}
