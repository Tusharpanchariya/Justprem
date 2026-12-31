"use client";

import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useCart } from "@/lib/context/CartContext";
import { COURSES, formatEUR, LEVEL_1_ID } from "@/lib/coursePricing";
import { LANGUAGES } from "@/lib/i18n/languages";
import { isReadyIn } from "@/lib/i18n/lessonMedia";
import { isVoice, VOICE_LANGUAGES, VOICE_PRICE_EUR, voiceFor, voiceId, type VoiceLanguage } from "@/lib/i18n/voices";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";

function useVoiceInCart() {
  const { items, addItem, removeItem, setIsCartOpen } = useCart();
  return {
    has: (voice: VoiceLanguage) => items.some((item) => item.id === voiceId(voice)),
    add: (voice: VoiceLanguage) => {
      const { id, orderName, slug, offerPriceEUR } = COURSES[voiceId(voice)];
      addItem({ id, name: orderName, slug, priceEUR: offerPriceEUR, image: getHarmoniumImageUrl("mainpage.JPG") });
      setIsCartOpen(false);
    },
    remove: (voice: VoiceLanguage) => removeItem(voiceId(voice)),
  };
}

/** Under a lesson, for a student whose page is in a language with a voice they do not have yet. */
export function VoiceOffer({ lessonId, owned }: { lessonId: string; owned: string[] }) {
  const router = useRouter();
  const { language, voices } = useLanguage();
  const cart = useVoiceInCart();
  const voice = voiceFor(language);
  if (!voices || !voice || !isReadyIn(lessonId, language) || owned.includes(voiceId(voice))) return null;

  return (
    <section className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-l-[3px] border-[var(--jp-copper)] bg-[var(--jp-surface)] px-5 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="font-serif text-xl text-[var(--jp-ink)]">Hear your lessons in this language</h2>
        <p className="mt-1 text-sm leading-6 text-[var(--jp-muted)]">Modules 1 to 4, spoken by your teacher. Paid once, for as long as you have the course. The subtitles are free.</p>
      </div>
      <button
        type="button"
        onClick={() => {
          cart.add(voice);
          router.push("/checkout");
        }}
        className="inline-flex min-h-11 cursor-pointer items-center gap-2 bg-[#35492F] px-5 text-base font-medium text-white transition-colors hover:bg-[#202E1D]"
      >
        <span>Add this voice</span>
        <span data-no-translate>{formatEUR(VOICE_PRICE_EUR)}</span>
      </button>
    </section>
  );
}

/** On the payment page beside Level 1: the languages the lessons can be heard in. */
export function CheckoutVoices() {
  const { items } = useCart();
  const cart = useVoiceInCart();
  const { voices } = useLanguage();
  if (!voices || !items.some(({ id }) => id === LEVEL_1_ID || isVoice(id))) return null;

  return (
    <fieldset className="border-t border-charcoal/10 pb-6 pt-6">
      <legend className="sr-only">Spoken languages</legend>
      <p className="text-base text-charcoal">Hear the lessons in another language</p>
      <p className="mt-1 text-sm leading-6 text-charcoal/75">
        <span>For each language</span> <span data-no-translate>{formatEUR(VOICE_PRICE_EUR)}</span>. <span>English, subtitles and texts are included.</span>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {VOICE_LANGUAGES.map((voice) => {
          const chosen = cart.has(voice);
          return (
            <label key={voice} className={`flex min-h-11 cursor-pointer items-center gap-3 border px-3 text-base transition-colors ${chosen ? "border-forest bg-forest/5" : "border-charcoal/20 hover:border-charcoal/40"}`}>
              <input type="checkbox" checked={chosen} onChange={() => (chosen ? cart.remove(voice) : cart.add(voice))} className="accent-forest" />
              <span data-no-translate lang={voice}>{LANGUAGES.find(({ id }) => id === voice)?.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
