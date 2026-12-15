"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Headphones, Music, Sliders, Sparkles } from "lucide-react";

const studioFeatures = [
  {
    title: "Sound Room",
    description: "Interactive harmonium keyboard paired with a tunable tanpura drone, sargam labels, and metronome.",
    href: "/practice-studio?tab=sound-room",
    icon: Headphones,
  },
  {
    title: "Scales & Ragas",
    description: "Choose your comfortable Sa across all 12 keys and explore devotional scale patterns.",
    href: "/practice-studio?tab=scales",
    icon: Music,
  },
  {
    title: "Chords & Family Chords",
    description: "See Major and Minor triads and how I, IV, V, and vi chords fit naturally together.",
    href: "/practice-studio?tab=chords",
    icon: Sliders,
  },
  {
    title: "Progressions & Transpose",
    description: "Loop real devotional chord flows and shift any progression cleanly to fit your voice.",
    href: "/practice-studio?tab=progressions",
    icon: Sparkles,
  },
];

export function PracticeStudioSection() {
  return (
    <section className="border-y border-charcoal/10 bg-[#eef1ec] px-6 py-20 md:px-12 md:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-start gap-12 lg:grid-cols-[1.05fr_1.15fr] lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6 }}
          >
            <p className="mb-3 text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs">
              Interactive Harmonium Sanctuary
            </p>
            <h2 className="font-serif text-[clamp(2rem,4vw,3.1rem)] leading-[1.02] text-charcoal">
              Practice Studio
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-charcoal/75 md:text-base">
              Warm up your fingers, find your vocal pitch, and explore harmonium scales, chords, progressions, and tanpura-guided practice directly in your browser.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                href="/practice-studio"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-forest px-8 py-3 text-xs font-medium uppercase tracking-widest text-ivory transition-colors hover:bg-charcoal"
              >
                Open Practice Studio
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/practice-studio?tab=sound-room"
                className="inline-flex min-h-12 items-center border-b border-charcoal pb-1 text-xs uppercase tracking-widest text-charcoal transition-colors hover:border-saffron hover:text-saffron"
              >
                Enter Sound Room
              </Link>
            </div>
          </motion.div>

          <div className="grid gap-4 sm:grid-cols-2">
            {studioFeatures.map((item, index) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: index * 0.08 }}
                >
                  <Link
                    href={item.href}
                    className="group flex h-full flex-col justify-between rounded-sm border border-charcoal/12 bg-ivory p-6 transition-colors hover:border-forest/40 hover:bg-white"
                  >
                    <div>
                      <Icon className="h-5 w-5 text-[#31594D]" strokeWidth={1.6} />
                      <h3 className="mt-4 font-serif text-xl text-charcoal transition-colors group-hover:text-[#31594D]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-charcoal/70 md:text-sm">
                        {item.description}
                      </p>
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#8C5E37]">
                      Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
