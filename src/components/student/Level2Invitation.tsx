import Image from "next/image";
import Link from "next/link";
import { COURSES, LEVEL_2_ID } from "@/lib/coursePricing";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

/** Shown where Level 2 will be, to students who do not have it. It never names a price. */
export function Level2Invitation({ className = "" }: { className?: string }) {
  const { level, name, route } = COURSES[LEVEL_2_ID];
  return (
    <section aria-label={`${level}, ${name}`} className={`grid overflow-hidden bg-[#31594D] text-[#F7F5EF] md:grid-cols-[2fr_3fr] ${className}`}>
      <div className="relative min-h-56 md:min-h-full">
        <Image src={getHarmoniumImageUrl("mainpage.JPG")} alt="Your teachers with their harmoniums" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
      </div>
      <div className="p-6 sm:p-9">
        <p className="text-sm uppercase tracking-[0.12em] text-[#EFC9A4]">{level} · {name}</p>
        <h2 className="mt-3 font-serif text-3xl leading-tight">There is more to sing</h2>
        <p className="mt-4 text-base leading-7 text-white/90">
          When these eleven kirtans begin to feel like old friends, the next ones are waiting for you.
        </p>
        <p className="mt-3 text-base leading-7 text-white/90">
          In {name} we go deeper into the feeling behind the music, with new kirtans, richer chords and a teacher beside you. There is no rush. Come when your heart says yes.
        </p>
        <Link href={route} className="mt-6 inline-flex min-h-11 items-center bg-[#F0B27F] px-6 text-base font-medium text-[#1C2F29] transition-colors hover:bg-[#F7F5EF]">
          See what is inside Level 2
        </Link>
      </div>
    </section>
  );
}

export const LEVEL_2_PREPARING_TEXT = "Your Level 2 kirtans are being prepared with love. They will appear here, and we will write to you when they do.";
