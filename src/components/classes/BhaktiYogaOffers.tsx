import Link from "next/link";
import { CourseOfferNote, CourseAmount, CoursePrice, IndiaNote, InstallmentNote, LevelThreePrice } from "@/components/course/CoursePrice";
import { COURSE_OFFERS } from "@/data/courseOffers";
import { COURSE_INTEREST_DETAILS } from "@/lib/courseAvailability";
import { COURSES, LEVEL_1_ID, LEVEL_2_ID, LEVEL_2_RECORDED_ID, SIX_MONTH_ID } from "@/lib/coursePricing";

const differences = [
  ["You know what you are singing", "Every kirtan comes with its meaning, word by word, and the prayer behind it."],
  ["The chords match the video", "Each chord in the book is shown on the keys as it is played in your lesson, phrase by phrase."],
  ["Your voice comes first", "Breath, Om and Sa–Pa come before chords, so the harmonium supports you and never covers you."],
  ["Rooted in a living tradition", "The course is offered from the Hari Bhakta Sampradāya, with verses named so you can read them yourself."],
];

const CARD = "flex min-h-[500px] flex-col p-8 md:p-12";
const TITLE = "mt-14 font-serif text-3xl leading-[1.1] tracking-tight lg:text-4xl";
const STATUS = "mt-5 inline-flex w-fit items-center gap-2 border px-4 py-3 text-[11px] font-bold uppercase tracking-[.16em]";
const DETAILS = "mt-8 space-y-3 border-t pt-8 text-sm leading-6";
const LIGHT_LINK = "mt-auto inline-flex min-h-11 items-center pt-16 text-xs font-medium uppercase tracking-widest text-[#ad684d] transition-colors hover:text-charcoal";

function CardLabel({ number, category, dark = false }: { number: string; category: string; dark?: boolean }) {
  return (
    <p className="flex gap-4 text-[10px] uppercase tracking-widest md:text-xs">
      <span className={dark ? "text-[#efd09a]" : "text-[#ad684d]"}>{number}</span>
      <span className={dark ? "text-ivory/85" : "text-[#ad684d]"}>{category}</span>
    </p>
  );
}

const items = (details: readonly string[]) => details.map((detail) => <li key={detail}>{detail}</li>);

export function BhaktiYogaOffers() {
  const level1 = COURSE_OFFERS[LEVEL_1_ID];
  const level2 = COURSE_OFFERS[LEVEL_2_ID];
  const sixMonths = COURSE_OFFERS[SIX_MONTH_ID];

  return <section id="class-offerings" className="bg-ivory px-6 py-20 text-charcoal md:px-12 md:py-32">
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-10 border-b border-charcoal/15 pb-20 md:grid-cols-[1.05fr_.9fr] md:items-end">
        <div><p className="text-[10px] uppercase tracking-[.22em] text-wood md:text-xs">01 / Path of Bhakti Yoga</p><h2 className="mt-7 font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[.82] tracking-[-.045em]">Slow. Steady.<br /><em className="text-[#ad684d]">Sacred.</em></h2></div>
        <div>
          <h3 className="font-serif text-xl leading-tight md:text-2xl">Bhakti Yoga is not only something we learn — it is something we live.</h3>
          <p className="mt-4 max-w-xl text-sm leading-6 text-charcoal/70">Choose the pace that feels right for you, from a simple introduction to a deep one-year sādhanā. Every step supports a bigger vision: an eco-conscious community in the Himalayas, with spaces for yoga, spiritual practice and service.</p>
          <p className="mt-4 max-w-xl text-sm leading-6 text-charcoal/70">A leaf, a flower, a fruit, a little water. In the Bhagavad Gītā (9.26) Krishna says that even this is enough, when it is offered with love. Here, the offering is your voice.</p>
          <p className="mt-4 max-w-xl text-sm leading-6 text-charcoal/70">You do not need experience, and you do not need a perfect voice. You begin with one breath, one note and one Name.</p>
        </div>
      </div>

      <h2 className="sr-only">What makes this course different</h2>
      <div className="mt-20 grid border-l border-t border-charcoal/15 sm:grid-cols-2 lg:grid-cols-4">
        {differences.map(([title, description]) => <article key={title} className="flex flex-col border-b border-r border-charcoal/15 p-6 md:p-7"><h3 className="font-serif text-2xl leading-tight tracking-tight">{title}</h3><p className="mt-5 text-pretty text-sm leading-6 text-charcoal/65">{description}</p><div className="mt-auto pt-6"><div className="w-6 border-t border-wood" /></div></article>)}
      </div>

      <div className="mt-20 grid gap-10 md:grid-cols-[1.05fr_.9fr] md:items-end">
        <div><p className="text-[10px] uppercase tracking-[.22em] text-wood md:text-xs">THE COURSE FRAMEWORK</p><h2 className="mt-7 font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.85]">Choose your<br /><em className="text-[#ad684d]">depth of practice.</em></h2></div>
        <div><p className="max-w-xs text-sm leading-6 text-charcoal/70">Three pathways, one intention: to let sacred sound become a practice you can carry into daily life and share with others.</p></div>
      </div>

      <div className="mt-14 grid lg:grid-cols-3">
        <article className={`${CARD} bg-[#f4efe5]`}>
          <CardLabel number="01" category={level1.category} />
          <h3 className={TITLE}>{level1.title}</h3>
          <p className="mt-6 text-sm leading-6 text-charcoal/70">{level1.description}</p>
          <p className="mt-10 font-serif text-5xl text-[#ad684d] md:text-6xl"><CoursePrice courseId={LEVEL_1_ID} oldClassName="text-3xl text-charcoal/50" /></p>
          <CourseOfferNote courseId={LEVEL_1_ID} className="mt-3 text-sm text-[#567262]" />
          <IndiaNote courseId={LEVEL_1_ID} className="mt-2 text-sm text-charcoal/75" />
          <ul className={`${DETAILS} border-charcoal/15 text-charcoal/70`}>{items(level1.details)}</ul>
          <Link href={COURSES[LEVEL_1_ID].route} className={LIGHT_LINK}>View full curriculum ↗</Link>
        </article>

        <article className={`${CARD} bg-[#567262] text-ivory`}>
          <CardLabel number="02" category={level2.category} dark />
          <h3 className={TITLE}>{level2.title}</h3>
          <p className="mt-6 text-sm leading-6 text-ivory/85">{level2.description}</p>
          <p className="mt-10 font-serif text-5xl text-[#efd09a] md:text-6xl"><CoursePrice courseId={LEVEL_2_ID} oldClassName="text-3xl text-ivory/70" /></p>
          <CourseOfferNote courseId={LEVEL_2_ID} className="mt-3 text-sm text-[#efd09a]" />
          <InstallmentNote className="mt-2 text-sm text-ivory/85" />
          <IndiaNote courseId={LEVEL_2_ID} className="mt-2 text-sm text-ivory/85" />
          <p className="mt-2 text-sm text-ivory/85">or <CourseAmount courseId={LEVEL_2_RECORDED_ID} /> without live lessons</p>
          <p className={`${STATUS} border-[#efd09a]/40 bg-white/10 text-[#efd09a]`}>{level2.status}</p>
          <ul className={`${DETAILS} border-white/20 text-ivory/85`}>{items(level2.details)}</ul>
          <div className="mt-auto pt-12">
            <Link href={COURSES[LEVEL_2_ID].route} className="inline-flex min-h-12 items-center justify-center bg-[#efd09a] px-6 text-xs uppercase tracking-widest text-forest transition-colors hover:bg-ivory">See both options ↗</Link>
          </div>
        </article>

        <article className={`${CARD} bg-[#f4efe5]`}>
          <CardLabel number="03" category={sixMonths.category} />
          <h3 className={TITLE}>{sixMonths.title}</h3>
          <p className="mt-6 text-sm leading-6 text-charcoal/70">{sixMonths.description}</p>
          <p className="mt-10 font-serif text-5xl text-[#ad684d] md:text-6xl"><LevelThreePrice /></p>
          <p className="mt-3 text-sm text-[#567262]">{sixMonths.priceNote}</p>
          <p className={`${STATUS} border-[#ad684d] bg-[#ad684d] text-ivory shadow-sm`}><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#efd09a]" />{sixMonths.status}</p>
          <ul className={`${DETAILS} border-charcoal/15 text-charcoal/70`}>{items(sixMonths.details)}</ul>
          <Link href={COURSE_INTEREST_DETAILS[SIX_MONTH_ID].route} className={LIGHT_LINK}>Ask for your place in the circle ↗</Link>
        </article>
      </div>
    </div>
  </section>;
}
