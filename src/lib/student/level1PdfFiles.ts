import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { unstable_cache } from "next/cache";
import { COURSE_MATERIALS_BUCKET } from "@/lib/storage/courseMaterials";
import { LEVEL_1_PDF_FOLDER, LEVEL_1_PDFS, PDF_LANGUAGES, TRANSLATED_PDF_KEYS, WEEKLY_PDFS, type PdfLanguage } from "@/lib/student/level1Pdfs";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** The keys of the Level 1 PDFs that are really in storage, so no page shows a link that cannot open. */
export const getAvailableLevel1Pdfs = unstable_cache(
  async (): Promise<string[]> => {
    const admin = createSupabaseAdminClient();
    if (!admin) return [];
    const { data, error } = await admin.storage.from(COURSE_MATERIALS_BUCKET).list(LEVEL_1_PDF_FOLDER, { limit: 200 });
    if (error) {
      console.error("Level 1 PDFs could not be listed:", error.message);
      return [];
    }
    const names = new Set([...(data ?? []).map((file: { name: string }) => file.name), ...WEEKLY_PDFS.map((pdf) => `${pdf.key}.pdf`)]);
    return LEVEL_1_PDFS.map((pdf) => pdf.key).filter((key) => names.has(`${key}.pdf`));
  },
  ["jp-level-1-pdfs-v3"],
  { revalidate: 60 },
);

/** The languages each lesson PDF is really in storage in, besides English. */
export const getLevel1PdfLanguages = unstable_cache(
  async (): Promise<Record<string, PdfLanguage[]>> => {
    const admin = createSupabaseAdminClient();
    if (!admin) return {};
    const found: Record<string, PdfLanguage[]> = {};
    const folders = await Promise.all(
      PDF_LANGUAGES.map(({ id }) => admin.storage.from(COURSE_MATERIALS_BUCKET).list(`${LEVEL_1_PDF_FOLDER}/${id}`, { limit: 200 })),
    );
    for (const [index, { data, error }] of folders.entries()) {
      if (error) console.error("Translated PDFs could not be listed:", error.message);
      const names = new Set((data ?? []).map((file: { name: string }) => file.name));
      for (const key of TRANSLATED_PDF_KEYS) if (names.has(`${key}.pdf`)) (found[key] ??= []).push(PDF_LANGUAGES[index].id);
    }
    return found;
  },
  ["jp-level-1-pdf-languages-v1"],
  { revalidate: 60 },
);

const links = new Map<string, { url: string; until: number }>();

/** A private storage link for the server's own use. It is never sent to the browser. */
export async function getLevel1PdfLink(key: string, language?: PdfLanguage) {
  const file = language ? `${language}/${key}` : key;
  const known = links.get(file);
  if (known && known.until > Date.now()) return known.url;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data } = await admin.storage.from(COURSE_MATERIALS_BUCKET).createSignedUrl(`${LEVEL_1_PDF_FOLDER}/${file}.pdf`, 600);
  if (!data?.signedUrl) return null;
  links.set(file, { url: data.signedUrl, until: Date.now() + 540_000 });
  return data.signedUrl as string;
}

/** The file of a kirtan of the week, or null when the key is another PDF. */
export async function readWeeklyPdf(key: string) {
  if (!WEEKLY_PDFS.some((pdf) => pdf.key === key)) return null;
  return readFile(join(process.cwd(), "src/assets/weekly", `${key}.pdf`));
}
