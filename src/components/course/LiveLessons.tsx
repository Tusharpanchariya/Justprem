import Image from "next/image";
import Link from "next/link";
import { formatEUR, LIVE_LESSON } from "@/lib/coursePricing";

// Real, public domain (CC0) photographs: Monika Murren (path) and Brodie Vissers (water), both from magdeleine.co.
const FOREST = {
  path: { src: "/course_images/lesson-forest-path.jpg", alt: "Sunlight falling through a deep green forest onto a quiet path", place: "object-[42%_50%]" },
  water: { src: "/course_images/lesson-forest-water.jpg", alt: "Green branches over still, clear water in a forest", place: "object-[48%_50%]" },
};

/** One-to-one lessons, shown inside a course page. Level 1 adds them for a price; Level 2 has them included. */
export function LiveLessons({ included = false }: { included?: boolean }) {
  const picture = included ? FOREST.water : FOREST.path;
  return (
    <section id="live-lessons" aria-labelledby="live-lessons-title">
      <div className="relative isolate flex min-h-[38rem] flex-col justify-between overflow-hidden bg-[#0d1a12] p-6 text-[#ebe6d8] sm:min-h-[36rem] sm:p-10">
        <Image src={picture.src} alt={picture.alt} fill sizes="(min-width: 896px) 896px, 180vw" className={`-z-20 object-cover ${picture.place}`} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgba(8,18,11,.72),rgba(8,18,11,.28)_48%,rgba(8,18,11,.1)_62%,rgba(8,18,11,.86))]" />
        <h2 id="live-lessons-title" className="font-serif uppercase leading-[.98]">
          <span className="block text-3xl text-[#d59a6c] sm:text-4xl">One to one</span>{" "}
          <span className="mt-2 block max-w-[9ch] text-[2.75rem] sm:max-w-[13ch] sm:text-[5.25rem]">Sit with your teacher</span>
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-serif text-4xl text-[#d59a6c]">{included ? "Included" : formatEUR(LIVE_LESSON.priceEUR)}</span>
          <span className="text-base">{included ? `${LIVE_LESSON.includedInLevel2} lessons, ${LIVE_LESSON.minutes} minutes each` : `₹${LIVE_LESSON.priceINR.toLocaleString("en-IN")} in India, ${LIVE_LESSON.minutes} minutes each`}</span>
        </p>
      </div>
      <p className="mt-6 max-w-2xl text-base leading-7 text-charcoal/80">
        {included
          ? `Your ${LIVE_LESSON.includedInLevel2} private lessons are part of Level 2, one after each module. There is nothing more to pay.`
          : "Would you like someone to listen and guide you? Add a private lesson whenever you wish. It is your choice, and the course is complete without it."}
      </p>
      <p className="mt-3 max-w-2xl text-base leading-7 text-charcoal/80">
        You choose a time that suits you, meet on Zoom, and afterwards your homework waits in your lessons.
      </p>
      {!included && <p className="mt-5 border-t border-charcoal/15 pt-4 text-base text-charcoal/75">You can ask for a lesson as soon as you have Level 1.</p>}
    </section>
  );
}

/** The way to the lessons from the student's own course page. */
export function LiveLessonsCard({ included }: { included: boolean }) {
  return (
    <section aria-label="One-to-one lessons" className="grid shrink-0 overflow-hidden bg-[var(--jp-surface)] md:grid-cols-[2fr_3fr]">
      <div className="relative min-h-52 bg-[#0d1a12]">
        <Image src={included ? FOREST.water.src : FOREST.path.src} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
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
