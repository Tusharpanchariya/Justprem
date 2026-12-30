import type { LanguageId } from "@/lib/i18n/languages";

/** Start in seconds, and the line. A line stays until the next one starts; an empty line leaves the picture free. */
export type Caption = [start: number, line: string];

/** The subtitles of a lesson in every language, timed to the English video. */
const CAPTIONS: Record<string, () => Promise<{ default: unknown }>> = {
  "1.1": () => import("@/lib/i18n/captions/1.1.json"),
  "1.2": () => import("@/lib/i18n/captions/1.2.json"),
  "1.3": () => import("@/lib/i18n/captions/1.3.json"),
  "1.4": () => import("@/lib/i18n/captions/1.4.json"),
  "2.1": () => import("@/lib/i18n/captions/2.1.json"),
  "2.2": () => import("@/lib/i18n/captions/2.2.json"),
  "2.3": () => import("@/lib/i18n/captions/2.3.json"),
  "2.4": () => import("@/lib/i18n/captions/2.4.json"),
  "2.5": () => import("@/lib/i18n/captions/2.5.json"),
  "2.6": () => import("@/lib/i18n/captions/2.6.json"),
  "2.7": () => import("@/lib/i18n/captions/2.7.json"),
  "3.1": () => import("@/lib/i18n/captions/3.1.json"),
  "3.2": () => import("@/lib/i18n/captions/3.2.json"),
  "3.3": () => import("@/lib/i18n/captions/3.3.json"),
  "4.1": () => import("@/lib/i18n/captions/4.1.json"),
  "4.2": () => import("@/lib/i18n/captions/4.2.json"),
  "4.3": () => import("@/lib/i18n/captions/4.3.json"),
  "4.4": () => import("@/lib/i18n/captions/4.4.json"),
};

/**
 * Lessons that have a video with its own voice in a language, kept beside the English file in the video storage.
 * Add a language here only after its file is there. The other lessons play in English, with subtitles.
 */
const VOICES: Record<string, readonly LanguageId[]> = {};

export const isReadyIn = (lessonId: string, language: unknown): language is LanguageId =>
  VOICES[lessonId]?.some((ready) => ready === language) ?? false;

export const hasCaptions = (lessonId: string, language: LanguageId) => language !== "en" && Object.hasOwn(CAPTIONS, lessonId);

export async function loadCaptions(lessonId: string, language: LanguageId): Promise<Caption[]> {
  const file = (await CAPTIONS[lessonId]?.())?.default as Partial<Record<LanguageId, Caption[]>> | undefined;
  return file?.[language] ?? [];
}
