import type { LanguageId } from "@/lib/i18n/languages";

/**
 * The spoken lessons in other languages, sold on top of a course. Subtitles, texts and PDFs stay free.
 * For everyone who has the languages. "off" in NEXT_PUBLIC_COURSE_VOICES takes the offer away again.
 */
export const VOICES_FOR_ALL = process.env.NEXT_PUBLIC_COURSE_VOICES !== "off";
export const VOICE_PRICE_EUR = 20;
export const VOICE_LANGUAGES = ["es", "fr", "it", "de", "ru", "zh"] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number];

export const VOICE_NAMES: Record<VoiceLanguage, string> = { es: "Spanish", fr: "French", it: "Italian", de: "German", ru: "Russian", zh: "Chinese" };

const LEVEL_1_PREFIX = "level-1-voice-";
/** The id of a language in the cart, on an order and in the enrolments. The storage function uses the same words. */
export const voiceId = (language: VoiceLanguage) => `${LEVEL_1_PREFIX}${language}`;
export const isVoice = (id: string) => VOICE_LANGUAGES.some((language) => voiceId(language) === id);

/** The voice for the language of the page. Both ways of writing Chinese are spoken the same. */
export const voiceFor = (language: LanguageId | string | null | undefined): VoiceLanguage | null =>
  language === "zh-Hant" ? "zh" : VOICE_LANGUAGES.find((voice) => voice === language) ?? null;
