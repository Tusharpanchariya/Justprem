"use client";

import Image from "next/image";
import Link from "next/link";
import { useLivePrices } from "@/hooks/useLivePrices";
import { formatMoney } from "@/lib/academy/courseCheckout";
import { LIVE_LESSON } from "@/lib/coursePricing";

const PICTURE = "/course_images/live-class.webp";
const PICTURE_ALT = "Shoorasena Das greeting with folded hands";

/** ₹5,000 for a visitor in India, €50 everywhere else. */
function useLessonPrice() {
  return useLivePrices().prices.upiINR ? formatMoney(LIVE_LESSON.priceINR, "INR") : formatMoney(LIVE_LESSON.priceEUR);
}

/** One-to-one lessons, shown inside a course page. Level 1 adds them for a price; Level 2 has them included. */
export function LiveLessons({ included = false }: { included?: boolean }) {
  const price = useLessonPrice();
  return (
    <section id="live-lessons" aria-labelledby="live-lessons-title">
      <div className="relative aspect-video overflow-hidden bg-sage">
        <Image src={PICTURE} alt={PICTURE_ALT} fill sizes="(min-width: 896px) 848px, 100vw" className="object-cover" />
      </div>
      <div className="mt-7 grid gap-6 sm:grid-cols-[1fr_auto] sm:gap-12">
        <div>
          <h2 id="live-lessons-title" className="text-balance font-serif text-3xl text-charcoal sm:text-4xl">Sit with your teacher, one to one</h2>
          <p className="mt-4 max-w-xl text-base leading-7 text-charcoal/80">
            {included
              ? `Your ${LIVE_LESSON.includedInLevel2} private lessons are part of Level 2. There is nothing more to pay.`
              : "Would you like someone to listen and guide you? Add a private lesson whenever you wish. It is your choice, and the course is complete without it."}
          </p>
          <p className="mt-3 max-w-xl text-base leading-7 text-charcoal/80">
            {`You choose a time that suits you, meet on Zoom for ${LIVE_LESSON.minutes} minutes, and afterwards your homework waits in your lessons.`}
          </p>
        </div>
        <p className="font-serif text-4xl text-[#ad684d] sm:text-right">{included ? "Included" : price}</p>
      </div>
      {!included && <p className="mt-5 border-t border-charcoal/15 pt-4 text-base text-charcoal/75">You can ask for a lesson as soon as you have Level 1.</p>}
    </section>
  );
}

/** The way to the lessons from the student's own course page. */
export function LiveLessonsCard({ included }: { included: boolean }) {
  const price = useLessonPrice();
  return (
    <section aria-label="One-to-one lessons" className="grid shrink-0 overflow-hidden bg-[var(--jp-surface)] md:grid-cols-[2fr_3fr]">
      <div className="relative min-h-52">
        <Image src={PICTURE} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
      </div>
      <div className="p-6 sm:p-8">
        <h2 className="font-serif text-2xl leading-tight text-[var(--jp-ink)]">A lesson with your teacher, one to one</h2>
        <p className="mt-3 text-base leading-7 text-[var(--jp-muted)]">
          {included
            ? `Your ${LIVE_LESSON.includedInLevel2} private lessons are included. Choose a time, and find your booked lessons and homework here.`
            : `Choose a time, and your teacher answers you. ${LIVE_LESSON.minutes} minutes on Zoom for ${price}.`}
        </p>
        <Link href="/student/live-classes?tab=book" className="mt-5 inline-flex min-h-11 items-center bg-[var(--jp-accent)] px-6 text-base font-medium">
          {included ? "Choose a time" : "Ask for a lesson"}
        </Link>
      </div>
    </section>
  );
}
