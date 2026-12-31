/** The languages of the website and the course. The first one is the language everything is written in. */
export const LANGUAGES = [
  { id: "en", name: "English", code: "EN" },
  { id: "es", name: "Español", code: "ES" },
  { id: "fr", name: "Français", code: "FR" },
  { id: "it", name: "Italiano", code: "IT" },
  { id: "de", name: "Deutsch", code: "DE" },
  { id: "pt", name: "Português", code: "PT" },
  { id: "ru", name: "Русский", code: "RU" },
  { id: "hi", name: "हिन्दी", code: "हिं" },
  { id: "ja", name: "日本語", code: "日本" },
  { id: "zh", name: "简体中文", code: "中文", tag: "zh-Hans" },
  { id: "zh-Hant", name: "繁體中文", code: "中文" },
] as const;

/** Translated, but not offered yet. Take one out of this list to show it in the menu. */
const LATER: readonly string[] = [];
export const OFFERED = LANGUAGES.filter((item) => !LATER.includes(item.id));

export type LanguageId = (typeof LANGUAGES)[number]["id"];

export const isLanguage = (value: unknown): value is LanguageId => OFFERED.some((item) => item.id === value);
export const languageTag = (id: LanguageId) => (id === "zh" ? "zh-Hans" : id);

/**
 * Off unless the environment turns it on, so that nothing changes on the live site by merging this.
 * Without it there is no menu, no language is loaded and the pages stay in English.
 */
export const LANGUAGES_ENABLED = process.env.NEXT_PUBLIC_COURSE_LANGUAGES === "on";
