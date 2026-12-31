import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { unstable_cache } from "next/cache";
import { COURSE_MATERIALS_BUCKET } from "@/lib/storage/courseMaterials";
import { LEVEL_1_PDF_FOLDER, LEVEL_1_PDFS, WEEKLY_PDFS } from "@/lib/student/level1Pdfs";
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

const links = new Map<string, { url: string; until: number }>();

/** A private storage link for the server's own use. It is never sent to the browser. */
export async function getLevel1PdfLink(key: string) {
  const known = links.get(key);
  if (known && known.until > Date.now()) return known.url;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data } = await admin.storage.from(COURSE_MATERIALS_BUCKET).createSignedUrl(`${LEVEL_1_PDF_FOLDER}/${key}.pdf`, 600);
  if (!data?.signedUrl) return null;
  links.set(key, { url: data.signedUrl, until: Date.now() + 540_000 });
  return data.signedUrl as string;
}

/** The file of a kirtan of the week, or null when the key is another PDF. */
export async function readWeeklyPdf(key: string) {
  if (!WEEKLY_PDFS.some((pdf) => pdf.key === key)) return null;
  return readFile(join(process.cwd(), "src/assets/weekly", `${key}.pdf`));
}
