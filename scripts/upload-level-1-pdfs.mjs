// Puts the Level 1 books and lesson PDFs into the private storage of the website.
//
//   node --env-file=.env.local scripts/upload-level-1-pdfs.mjs "D:\Lesson-PDFs"            shows what it would do
//   node --env-file=.env.local scripts/upload-level-1-pdfs.mjs "D:\Lesson-PDFs" --upload   uploads
//
// Unzip Lesson-PDFs.zip and put both books in the same folder first. Needs Node 22.18 or newer.
// Lesson PDFs are recognised by the number at the start of their name, kirtans by number and name, the books by their name.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { LEVEL_1_LESSON_PDFS, LEVEL_1_PDF_FOLDER, LEVEL_1_PDFS } from "../src/lib/student/level1Pdfs.ts";

const BUCKET = "course-materials";
const MAX_MB = 50;
const folder = process.argv[2];
const upload = process.argv.includes("--upload");
if (!folder || folder.startsWith("--")) {
  console.error("Give the folder with the PDFs.");
  process.exit(1);
}

const keys = new Set(LEVEL_1_PDFS.map((pdf) => pdf.key));
const plain = (text) => text.toLowerCase().replace(/[^a-z]/g, "");
const kirtans = LEVEL_1_LESSON_PDFS.filter((pdf) => pdf.moduleId === "module-5");

/** "2.1-2.7 …" is the one PDF for all of module 2. A kirtan is found by its name, because its number changed. */
function keyFor(name) {
  if (/level[ _-]?1[ _-]with[ _-]kirtans/i.test(name)) return "study-book";
  if (/^for the guys|handbook|play[ _-]?sing[ _-]?prem|level[ _-]?one[ _-]?book/i.test(name)) return /woman|women|girl|lady|ladies/i.test(name) ? "handbook-woman" : "handbook";
  const number = /^(\d)[._](\d{1,2})(?!\d)/.exec(name);
  if (!number) return null;
  if (number[1] === "5") return kirtans.find((pdf) => plain(name).includes(plain(pdf.title)) && pdf.title.startsWith(`5.${Number(number[2])} `))?.key ?? "?";
  if (number[1] === "2") return "2.1-2.7";
  const key = `${number[1]}.${Number(number[2])}`;
  return keys.has(key) ? key : null;
}

const files = readdirSync(folder, { recursive: true })
  .map((name) => join(folder, String(name)))
  .filter((path) => path.toLowerCase().endsWith(".pdf") && !basename(path).startsWith("."));
const found = new Map();
let problems = 0;
const problem = (message) => {
  problems += 1;
  console.error(`!  ${message}`);
};

for (const path of files) {
  const key = keyFor(basename(path));
  const size = statSync(path).size / 1024 / 1024;
  if (key === "?") problem(`${basename(path)}: its number and name are not from the new book order. Use the PDFs that came with part 2 of the notes.`);
  else if (!key) console.log(`-  ${basename(path)}: not a Level 1 PDF, skipped`);
  else if (found.has(key)) problem(`${basename(path)} and ${basename(found.get(key))} are both "${key}". Keep one.`);
  else if (size > MAX_MB) problem(`${basename(path)} is ${Math.round(size)} MB. Make a smaller web version first (at most ${MAX_MB} MB).`);
  else {
    found.set(key, path);
    console.log(`ok ${key.padEnd(10)} ${basename(path)} (${size.toFixed(1)} MB)`);
  }
}
for (const pdf of LEVEL_1_PDFS) if (!found.has(pdf.key)) console.log(`?  Missing: ${pdf.title}`);

if (!upload) {
  console.log("\nNothing was uploaded. Add --upload to upload the files marked ok.");
  process.exit(problems ? 1 : 0);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are needed.");
  process.exit(1);
}
const { createClient } = await import("@supabase/supabase-js");
const storage = createClient(url, secret, { auth: { persistSession: false } }).storage.from(BUCKET);
for (const [key, path] of found) {
  const { error } = await storage.upload(`${LEVEL_1_PDF_FOLDER}/${key}.pdf`, readFileSync(path), { contentType: "application/pdf", upsert: true });
  if (error) problem(`${key}: ${error.message}`);
  else console.log(`Uploaded ${key}`);
}
process.exit(problems ? 1 : 0);
