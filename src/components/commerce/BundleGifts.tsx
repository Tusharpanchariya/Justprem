"use client";

import { Gift } from "lucide-react";
import { useCoursePrice } from "@/hooks/useLivePrices";
import { level1Gift, type Level1Gift } from "@/lib/bundles";
import { useCart } from "@/lib/context/CartContext";
import { formatEUR, LEVEL_1_ID } from "@/lib/coursePricing";

function FreeInsteadOf({ priceEUR, large = false }: { priceEUR: number; large?: boolean }) {
  return (
    <p className="shrink-0 text-right">
      <s className="block text-sm text-charcoal/70">{formatEUR(priceEUR)}</s>
      <span className={large ? "font-serif text-2xl text-[#3f604b]" : "text-base font-medium text-[#3f604b]"}>Free</span>
    </p>
  );
}

/** On the page of a harmonium: what comes with it. */
export function HarmoniumGift() {
  const { priceEUR } = useCoursePrice(LEVEL_1_ID);
  return (
    <section aria-labelledby="harmonium-gift" className="mb-10 bg-[#f4efe5] p-6 md:p-8">
      <h2 id="harmonium-gift" className="font-serif text-3xl leading-tight text-charcoal">Your harmonium comes with your first lessons</h2>
      <div className="mt-6 flex items-start gap-4">
        <Gift aria-hidden="true" className="mt-1 h-6 w-6 shrink-0 text-[#a35e44]" strokeWidth={1.5} />
        <p className="min-w-0 flex-1 text-base font-medium leading-7 text-charcoal">Awakening, our Level 1 course, is a gift</p>
        <FreeInsteadOf priceEUR={priceEUR} large />
      </div>
      <p className="mt-2 text-base leading-7 text-charcoal/75 md:pl-10">29 recorded lessons and 11 kirtans, from your very first note. Yours for life, so you can begin before the harmonium arrives.</p>
      <p className="mt-4 text-sm leading-6 text-charcoal/75 md:pl-10">For a harmonium at its full price. This gift cannot be combined with a discount code.</p>
    </section>
  );
}

/** On the page of Level 2: Level 1 is inside. */
export function Level1Included({ dark = false }: { dark?: boolean }) {
  const { priceEUR } = useCoursePrice(LEVEL_1_ID);
  return (
    <div className={`mt-7 border-l-[3px] py-1 pl-4 ${dark ? "border-[#d59a6c]" : "border-[#ad684d]"}`}>
      <p className={`text-base font-medium leading-7 ${dark ? "text-[#d59a6c]" : "text-[#a35e44]"}`}>
        <span>Level 1 is our gift</span> <s className="ml-1 font-normal opacity-80">{formatEUR(priceEUR)}</s>
      </p>
      <p className="text-base leading-7">Awakening comes free with Level 2. Start with it today.</p>
    </div>
  );
}

/** In the cart. */
export function GiftLine() {
  return <GiftRow gift={level1Gift(useCart().items, false)} />;
}

/** Level 1 as a line of its own, at no cost. */
export function GiftRow({ gift }: { gift: Level1Gift }) {
  const { priceEUR } = useCoursePrice(LEVEL_1_ID);
  if (!gift) return null;
  return (
    <div className="flex items-center gap-4 border-l-[3px] border-[#ad684d] bg-[#f4efe5] p-4 text-charcoal">
      <Gift aria-hidden="true" className="h-6 w-6 shrink-0 text-[#a35e44]" strokeWidth={1.5} />
      <div className="min-w-0 flex-1">
        <p className="font-serif text-lg leading-snug">Awakening, Level 1</p>
        <p className="mt-0.5 text-sm leading-6 text-charcoal/75">{gift === "level2" ? "Our gift with Level 2, digital book included" : "Our gift with your harmonium, digital book included"}</p>
      </div>
      <FreeInsteadOf priceEUR={priceEUR} />
    </div>
  );
}
