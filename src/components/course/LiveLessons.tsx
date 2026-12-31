import Image from "next/image";
import Link from "next/link";
import { formatEUR, LIVE_LESSON } from "@/lib/coursePricing";

// Real photos: an online lesson at the teacher's home, and a Just Prem harmonium.
const PICTURES = {
  lesson: { src: "/course_images/live-lesson-room.jpg", alt: "A real online lesson: a laptop on a green stool, and a hand on the bellows of a purple harmonium" },
  harmonium: { src: "/course_images/live-lesson-harmonium.jpg", alt: "Hands playing a purple Just Prem harmonium outdoors" },
};

/** One-to-one lessons, shown inside a course page. Level 1 adds them for a price; Level 2 has them included. */
export function LiveLessons({ included = false }: { included?: boolean }) {
  const picture = included ? PICTURES.harmonium : PICTURES.lesson;
  return (
    <section id="live-lessons" aria-labelledby="live-lessons-title">
      <div className="relative flex aspect-[3/4] flex-col justify-end overflow-hidden bg-[#3e3a20] p-3 sm:aspect-[10/9] sm:p-6">
        <Image src={picture.src} alt={picture.alt} fill sizes="(min-width: 896px) 848px, 100vw" className="object-cover" />
        <div className={`relative rounded-3xl border border-[#bedcc8]/35 bg-[#1c4234]/60 p-6 text-white shadow-[inset_0_1px_0_rgba(255,255,255,.25)] backdrop-blur-lg backdrop-saturate-130 sm:p-8 ${included ? "" : "sm:ml-auto sm:w-[68%]"}`}>
          <h2 id="live-lessons-title" className="text-balance font-serif text-3xl leading-tight sm:text-4xl">Sit with your teacher, one to one</h2>
          <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-white/25 pt-4">
            <p className="font-serif text-3xl">{included ? "Included" : formatEUR(LIVE_LESSON.priceEUR)}</p>
            <p className="text-base">
              {included ? `${LIVE_LESSON.includedInLevel2} lessons, ${LIVE_LESSON.minutes} minutes each` : `₹${LIVE_LESSON.priceINR.toLocaleString("en-IN")} in India, ${LIVE_LESSON.minutes} minutes each`}
            </p>
          </div>
        </div>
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
      <div className="relative min-h-52">
        <Image src={PICTURES.lesson.src} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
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
