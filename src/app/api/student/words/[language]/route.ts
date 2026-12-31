import { visitorHasLevel1 } from "@/lib/i18n/access";

const WORDS: Record<string, () => Promise<{ default: Record<string, string> }>> = {
  es: () => import("@/lib/i18n/studentWords/es.json"),
  fr: () => import("@/lib/i18n/studentWords/fr.json"),
  it: () => import("@/lib/i18n/studentWords/it.json"),
  de: () => import("@/lib/i18n/studentWords/de.json"),
  pt: () => import("@/lib/i18n/studentWords/pt.json"),
  ja: () => import("@/lib/i18n/studentWords/ja.json"),
  ru: () => import("@/lib/i18n/studentWords/ru.json"),
  hi: () => import("@/lib/i18n/studentWords/hi.json"),
  zh: () => import("@/lib/i18n/studentWords/zh.json"),
  "zh-Hant": () => import("@/lib/i18n/studentWords/zh-Hant.json"),
};

/**
 * The translated words of the lesson stories, their questions and the kirtans, only for students of the course.
 * New words of paid lessons belong in studentWords, never in dictionaries: every visitor can read those.
 */
export async function GET(_request: Request, context: { params: Promise<{ language: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const { language } = await context.params;
  if (!Object.hasOwn(WORDS, language)) return Response.json({ error: "This language is not here." }, { status: 404, headers });
  if (!(await visitorHasLevel1())) return Response.json({ error: "These words come with the course." }, { status: 403, headers });
  return Response.json((await WORDS[language]()).default, { headers });
}
