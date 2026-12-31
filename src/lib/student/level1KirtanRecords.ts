import { LEVEL_1_KIRTANS, parseKirtanLine } from "@/data/kirtansLevel1";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import type { KirtanRecord } from "@/lib/student/catalogData";

/** Always from the code, not the database, so the guide shows exactly the chords of the book. */
export const LEVEL_1_KIRTAN_RECORDS: KirtanRecord[] = LEVEL_1_KIRTANS.map((kirtan, index) => {
  const lines = kirtan.sections.flatMap((section, sectionIndex) => section.lines.map((line) => ({ section, sectionIndex, line })));
  return {
    id: kirtan.id,
    course_id: LEVEL_1_ID,
    slug: kirtan.id,
    lesson_id: kirtan.lessonId,
    number: kirtan.number,
    title: kirtan.title,
    former_title: kirtan.formerTitle ?? null,
    level: "Beginner",
    deity_category: kirtan.deity,
    original_key: kirtan.originalKey,
    learning_key: kirtan.originalKey,
    scale_type: kirtan.originalKey.endsWith("m") ? "Minor" : "Major",
    tempo: "",
    description: kirtan.listenFor,
    meaning: kirtan.glossary.map(([word, meaning]) => `${word}: ${meaning}`).join(" "),
    glossary: kirtan.glossary,
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: null,
    pdf_file_name: null,
    is_public_preview: kirtan.id === "ganapati-bappa-morya",
    sort_order: index + 1,
    lyrics: lines.map(({ section, sectionIndex, line }, lineIndex) => ({
      line_order: lineIndex + 1,
      section: sectionIndex,
      stanza_label: section.label,
      repeat: section.repeat,
      segments: parseKirtanLine(line),
      phonetic_line: "",
      translation_line: "",
    })),
  };
});
