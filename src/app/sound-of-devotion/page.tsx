import Image from "next/image";
import { BookOffer } from "@/components/course/BookOffer";
import Link from "next/link";
import { BhaktiYogaOffers } from "@/components/classes/BhaktiYogaOffers";
import { ReadMoreText } from "@/components/ReadMoreText";
import { CourseOfferNote, CoursePrice } from "@/components/course/CoursePrice";
import { COURSE_MODULES, TEACHER_NAME } from "@/data/courseData";
import { COURSES, LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

const foundations = [
  ["01", "Harmonium", "A practical foundation in posture, bellows, notes, scales, chords, melody and playing while singing."],
  ["02", "Awakening the voice", "Breath, resonance, pitch and vocal freedom — finding your natural voice without forcing."],
  ["03", "Breath & meditation", "Create space for awareness with conscious breathing, silent listening and simple pranayama."],
  ["04", "Sanskrit & mantra", "Approach pronunciation, rhythm, meaning and repetition with care and awareness."],
  ["05", "Sacred sound", "Explore nāda through tone, vibration, silence, listening and devotional intention."],
  ["06", "Bhakti Yoga", "Meet devotion, nāma, bhāva, satsaṅga and seva through practical experience."],
  ["07", "Learn to sing & play", "Listen → Repeat → Sing → Play → Combine → Express."],
  ["08", "Kīrtan", "Build confidence with call and response, simple transitions and a personal kīrtan flow."],
];

/** One line for each module of the recorded course, in course order. */
const moduleSummaries = [
  "Welcome, our journey, Bhakti Yoga, Nāda Yoga and the sound of Om.",
  "Its story, what is inside, posture, bellows, fingers and the keyboard.",
  "Warm-up with Om, Sa and Pa, and sargam with the harmonium.",
  "Five major scales, minor scales, chords and family chords.",
  "Eleven kirtans to sing and play, with words, meaning and chords.",
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-6 text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs">—&nbsp;&nbsp; {children}</p>;
}

export default function SoundOfDevotionPage() {
  return (
    <div className="overflow-hidden bg-ivory pt-20 text-charcoal selection:bg-[#d9b29c] selection:text-forest">
      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-16 md:grid-cols-[1.03fr_.97fr] md:items-center md:gap-16 md:px-12 md:py-28">
        <div className="max-w-2xl">
          <Eyebrow>Recorded course and live guidance · Path of Bhakti Yoga</Eyebrow>
          <h1 className="font-bodoni text-[clamp(2.5rem,6vw,5rem)] leading-[.82] tracking-[-.045em]">
            THE SOUND<br />
            <em className="font-bodoni italic text-[#ad684d]">of devotion</em>
          </h1>
          <p className="mt-9 max-w-xl text-balance font-serif text-xl leading-tight md:text-2xl">A journey into voice, mantra, harmonium and Bhakti Yoga.</p>
          <p className="mt-4 max-w-lg text-pretty text-sm leading-7 text-charcoal/70 md:text-base">Learn to connect with your own voice, understand sacred sound, chant Sanskrit mantras with awareness, and accompany your voice on the harmonium.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <div>
              <Link href={COURSES[LEVEL_1_ID].route} className="inline-flex min-h-12 items-center justify-center gap-1.5 bg-[#567262] px-3 text-xs uppercase tracking-wider lg:px-6 lg:tracking-widest text-ivory transition-colors hover:bg-forest">
                <span>Explore Recorded Course · <CoursePrice courseId={LEVEL_1_ID} /> ↗</span>
              </Link>
              <CourseOfferNote courseId={LEVEL_1_ID} className="mt-2 text-xs text-charcoal/70" />
            </div>
            <Link href="#class-offerings" className="inline-flex min-h-12 items-center justify-center self-start border border-charcoal/20 px-6 text-xs uppercase tracking-widest hover:border-charcoal transition-colors">1-on-1 Mentorship&nbsp; ↓</Link>
          </div>
        </div>
        <figure className="relative aspect-[4/5] overflow-hidden bg-sage shadow-[16px_16px_0_#e8e0d1] md:aspect-[4/4.25]">
          <Image src={getHarmoniumImageUrl("mainpage.JPG")} alt="Prem and Ananda with their harmoniums" fill priority sizes="(max-width: 768px) 100vw, 48vw" className="object-cover object-center" />
          <figcaption className="absolute bottom-4 left-4 bg-ivory px-4 py-3 font-serif text-sm italic">A personal practice<br />in sacred sound</figcaption>
        </figure>
      </section>

      <BhaktiYogaOffers />

      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 md:grid-cols-2 md:gap-28 md:px-12 md:py-36">
        <div>
          <Eyebrow>02 / The idea</Eyebrow>
          <h2 className="max-w-md font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.85]">More than a<br /><em className="text-[#ad684d]">singing course.</em></h2>
          <div className="mt-10 relative w-48 aspect-[3/4] shadow-md">
            <Image src="/course_images/Image-24C126EF-EyumiWlBmSz113gStulPlchY4rjGmt.jpeg" alt="Path of Bhakti Yoga - Voice for Devotion" fill sizes="192px" className="object-cover" />
          </div>
        </div>
        <div className="max-w-xl self-center text-base leading-7 text-charcoal/70 md:text-lg">
          <p className="text-balance font-serif text-3xl leading-tight text-charcoal">The Sound of Devotion is a journey into sound as a practice.</p>
          <p className="mt-4">This course brings together the practical foundations of harmonium and singing with breath, meditation, mantra, Sanskrit, Bhakti Yoga and the deeper experience of sacred sound.</p>
          <p className="mt-4">You will not simply learn songs. You will learn how to listen. How to breathe. How to find your natural voice. How to understand the mantra. How to feel melody. How to accompany yourself.</p>
          <p className="mt-4 font-serif text-2xl italic text-[#ad684d]">And how to allow sound to become an expression of devotion.</p>
        </div>
      </section>

      <section id="journey" className="mx-auto max-w-7xl px-6 py-20 md:px-12 md:py-32">
        <div className="grid gap-8 border-b border-charcoal/15 pb-10 md:grid-cols-[1.1fr_.9fr] md:items-end">
          <div><Eyebrow>03 / The foundations</Eyebrow><h2 className="font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.85]">What you will<br /><em className="text-[#ad684d]">learn</em></h2></div>
          <p className="max-w-sm text-sm leading-6 text-charcoal/70 md:text-base">Eight strands of practice, woven together into one clear and personal path.</p>
        </div>
        <div className="grid border-l border-charcoal/15 sm:grid-cols-2 lg:grid-cols-4">
          {foundations.map(([number, title, description]) => <article key={number} className="flex min-h-64 flex-col border-b border-r border-charcoal/15 p-6 md:p-7"><p className="text-[10px] tracking-widest text-[#ad684d]">{number}</p><h3 className="mt-10 font-serif text-2xl leading-tight tracking-tight">{title}</h3><p className="mt-5 text-pretty text-sm leading-6 text-charcoal/65">{description}</p><div className="mt-auto pt-6"><div className="w-6 border-t border-wood" /></div></article>)}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl overflow-hidden bg-[#f0ece1] md:grid-cols-2">
        <div className="relative min-h-96"><Image src="/course_images/Image-24BA899D-bc2YY8TmvwLa4GWFYg60irwSzgbDrk.jpeg" alt="A personal sacred sound practice" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover object-center" /></div>
        <div className="p-8 md:p-14 lg:p-20"><Eyebrow>Learn through experience</Eyebrow><h2 className="font-serif text-[clamp(2.2rem,4vw,3.5rem)] leading-[.88]">Listen to the sound.<br /><em className="text-[#ad684d]">Feel the vibration.</em></h2><p className="mt-7 font-serif text-2xl">Discover the space within it.</p><p className="mt-2 text-sm leading-6 text-charcoal/65">We explore nāda — sacred sound — not as a promise of quick transformation, but as a contemplative and devotional practice.</p><div className="mt-8 grid grid-cols-2 gap-y-4 text-sm text-[#567262]"><span>✓&nbsp; Breath</span><span>✓&nbsp; Tone</span><span>✓&nbsp; Pitch</span><span>✓&nbsp; Resonance</span><span>✓&nbsp; Silence</span><span>✓&nbsp; Intention</span></div></div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-20 md:px-12 md:py-32">
        <div className="grid gap-8 border-b border-charcoal/15 pb-10 md:grid-cols-[1.1fr_.9fr] md:items-end"><div><Eyebrow>04 / Inside the course</Eyebrow><h2 className="font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.85]">Five modules.<br /><em className="text-[#ad684d]">A lasting practice.</em></h2></div><p className="max-w-sm text-sm leading-6 text-charcoal/70 md:text-base">From your first breath to your first full kirtan.</p></div>
        <ol className="grid md:grid-cols-2">{COURSE_MODULES.map((module, index) => <li key={module.id} className="grid min-h-32 grid-cols-[40px_1fr_auto] gap-3 border-b border-charcoal/15 py-7 md:px-6"><span aria-hidden="true" className="font-serif text-2xl leading-tight text-[#ad684d]">{index + 1}</span><div><h3 className="font-serif text-2xl leading-tight tracking-tight">{module.title}</h3><p className="mt-3 max-w-md text-pretty text-sm leading-6 text-charcoal/65">{moduleSummaries[index]}</p></div><span className="pt-1 text-sm text-charcoal/65">{module.lessons.length} lessons</span></li>)}</ol>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 text-center md:px-12 md:py-24">
        <h2 className="text-balance font-serif text-[clamp(1.75rem,3.6vw,3.25rem)] leading-tight">When the course ends, <em className="text-[#ad684d]">your practice begins.</em></h2>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-20 md:grid-cols-2 md:gap-20 md:py-36"><div className="relative aspect-[4/5] overflow-hidden"><Image src="/course_images/justprem-kirtan.png" alt="Prem and Ananda singing and playing harmonium" fill sizes="(max-width: 768px) 100vw, 45vw" className="object-cover object-center" /></div><div className="max-w-xl"><Eyebrow>A private experience</Eyebrow><h2 className="font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.86]">Your voice<br /><em className="text-[#ad684d]">is unique.</em></h2><p className="mt-8 text-pretty text-base leading-7 text-charcoal/70">Unlike a large group course, every session is adapted to your voice, musical experience, harmonium level, learning speed, repertoire, questions and personal practice.</p><ul className="mt-7 space-y-3 text-sm leading-6 text-[#567262]"><li>—&nbsp; Complete beginners welcome</li><li>—&nbsp; Direct corrections and guidance</li><li>—&nbsp; Learn at your own natural pace</li><li>—&nbsp; A harmonium is recommended between sessions</li></ul></div></section>

      <div className="mx-auto max-w-6xl px-6 pb-20 md:pb-28"><BookOffer /></div>

      <section className="bg-[#f0ece1] px-6 py-20 md:py-32"><div className="mx-auto grid max-w-6xl gap-12 md:grid-cols-2 md:items-center"><div className="max-w-xl"><Eyebrow>05 / Your invitation</Eyebrow><h2 className="font-serif text-[clamp(2.2rem,4vw,3.8rem)] leading-[.84]">Your voice is an<br /><em className="text-[#ad684d]">instrument of connection.</em></h2><p className="mt-7 max-w-md text-pretty text-base leading-7 text-charcoal/70">You do not need a perfect voice. You do not need to become a professional musician. You only need the willingness to listen, practice and express.</p></div><aside className="mx-auto w-full max-w-md border border-charcoal/15 bg-ivory p-8 shadow-[12px_12px_0_#e4ddce] md:p-10"><Eyebrow>The Sound of Devotion</Eyebrow><h3 className="font-serif text-3xl leading-tight">Path of Bhakti Yoga</h3><p className="mt-7 font-serif text-6xl text-[#ad684d]"><CoursePrice courseId={LEVEL_2_ID} oldClassName="text-3xl text-charcoal/50" /></p><CourseOfferNote courseId={LEVEL_2_ID} className="mt-3 text-sm text-[#567262]" /><ul className="mt-7 space-y-3 border-t border-charcoal/15 pt-6 text-sm leading-6 text-charcoal/70"><li>Full recorded course + 4 private live lessons</li><li>90 minutes each, one after each module</li><li>At your own pace, approximately 2 months</li><li>Digital practice manual included</li></ul><Link href={COURSES[LEVEL_2_ID].route} className="mt-8 flex min-h-12 items-center justify-center bg-[#567262] px-6 text-xs uppercase tracking-widest text-ivory transition-colors hover:bg-forest">Begin your journey&nbsp; ↗</Link><p className="mt-4 text-center text-xs leading-5 text-charcoal/60">A harmonium is recommended for practice between sessions.</p></aside></div></section>
      <section className="mx-auto max-w-7xl px-6 py-20 md:px-12 md:py-32">
        <div className="grid gap-10 md:grid-cols-[1.05fr_.9fr] md:items-end mb-16">
          <div><p className="mb-6 text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs">06 / YOUR GUIDES</p><h2 className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[.82] tracking-[-.045em]">Walk with<br /><em className="text-[#ad684d]">trusted guides.</em></h2></div>
          <div><p className="max-w-md text-sm leading-6 text-charcoal/70">Every student is met with presence, patience and practical guidance throughout the journey.</p></div>
        </div>

        <div className="grid lg:grid-cols-2 bg-[#f4efe5]">
          <div className="grid items-start gap-8 p-8 md:grid-cols-[auto_1fr] lg:grid-cols-1 lg:p-10 border-b lg:border-b-0 lg:border-r border-charcoal/15">
            <div className="relative aspect-[4/5] w-32 md:w-40 lg:w-full shrink-0 shadow-md">
              <Image src="/course_images/shoorsena.jpeg" alt={TEACHER_NAME} fill sizes="(min-width: 1024px) 560px, 160px" className="object-cover" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-charcoal/50">BHAKTI GUIDE · HARMONIUM TEACHER</p>
              <h3 className="mt-4 font-serif text-3xl lg:text-4xl text-charcoal">{TEACHER_NAME}</h3>
              <ReadMoreText
                previewText={<p>{TEACHER_NAME} alchemized the seed that was planted in his heart during his own healing journey into a vision. With the blessing of his Guru, that seed became Just Prem and is now flourishing beyond his self-transformation, in service of his dharma.</p>}
                fullText={<div className="space-y-4">
                  <p>{TEACHER_NAME} alchemized the seed that was planted in his heart during his own healing journey into a vision. With the blessing of his Guru, that seed became Just Prem and is now flourishing beyond his self-transformation, in service of his dharma.</p>
                  <p>In Sanskrit, Prem is the highest expression of Divine Love—a love that asks nothing in return, a love that transforms from the inside out. Through kirtans, pilgrimages in the Himalayas, moments of silence, yoga or casual conversations, {TEACHER_NAME.split(" ")[0]}&apos;s deepest wish is to help others remember who they truly are, by building bridges between the heart and the Divine, with music and sound as a prayer.</p>
                  <p>To walk this path with an open heart. To keep healing, keep learning and keep serving. And to remind every soul he meets that they have always belonged—to love, to each other and to God.</p>
                </div>}
              />
            </div>
          </div>

          <div className="grid items-start gap-8 p-8 md:grid-cols-[auto_1fr] lg:grid-cols-1 lg:p-10">
            <div className="relative aspect-[4/5] w-32 md:w-40 lg:w-full shrink-0 shadow-md bg-[#f1ede3]">
              <Image src="/course_images/anupSingh.jpeg" alt="Anup Singh" fill sizes="(min-width: 1024px) 560px, 160px" className="object-cover" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-widest text-charcoal/50">VOICE · MANTRA · SACRED SOUND</p>
              <h3 className="mt-4 font-serif text-3xl lg:text-4xl text-charcoal">Anup Singh</h3>
              <ReadMoreText
                previewText={<p>Anup Singh is a classically trained Indian musician and multi-instrumentalist with over 20 years of experience.</p>}
                fullText={<div className="space-y-4">
                  <p>Anup Singh is a classically trained Indian musician and multi-instrumentalist with over 20 years of experience.</p>
                  <p>Through the depth of Indian classical ragas, he creates a space for people to explore their voice, reconnect with themselves, and experience music as a path of inner harmony by blending classical knowledge with intuitive, heart-centered presence, and supporting voice opening and authentic self-expression.</p>
                </div>}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="relative min-h-[620px] bg-forest px-6 py-20 text-ivory md:min-h-[680px] md:py-32"><Image src={getHarmoniumImageUrl("mainpage.JPG")} alt="The Sound of Devotion" fill sizes="100vw" className="object-cover object-center opacity-35" /><div className="absolute inset-0 bg-gradient-to-r from-forest via-forest/70 to-transparent" /><div className="relative mx-auto max-w-7xl"><Eyebrow>The journey begins with one sound</Eyebrow><h2 className="max-w-3xl font-bodoni text-[clamp(2.8rem,6vw,5.5rem)] leading-[.82] tracking-[-.045em]">THE SOUND<br /><em className="font-bodoni italic text-[#efc797]">of devotion</em></h2><p className="mt-9 max-w-md font-serif text-2xl italic leading-relaxed">From breath to voice.<br />From voice to vibration.<br />From vibration to devotion.</p><div className="mt-8 flex flex-wrap gap-4"><Link href={COURSES[LEVEL_1_ID].route} className="inline-flex min-h-12 items-center justify-center bg-ivory px-6 text-xs uppercase tracking-widest text-forest transition-colors hover:bg-[#efc797]">Begin your journey&nbsp; ↗</Link><Link href="/harmoniums" className="inline-flex min-h-12 items-center justify-center px-4 text-xs uppercase tracking-widest hover:text-[#efc797]">Explore JustPrem.shop&nbsp; ↗</Link></div></div></section>
    </div>
  );
}
