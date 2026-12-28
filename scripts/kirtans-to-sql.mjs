// Writes supabase_level_1_kirtans.sql from src/data/kirtansLevel1.ts, so the database and the Kirtan Guide never differ.
// Run from the project folder with Node 22.18 or newer: node scripts/kirtans-to-sql.mjs
import { writeFileSync } from "node:fs";
import { LEVEL_1_KIRTANS, parseKirtanLine } from "../src/data/kirtansLevel1.ts";

const text = (value) => `'${value.replaceAll("'", "''")}'`;
const ids = LEVEL_1_KIRTANS.map((kirtan) => text(kirtan.id)).join(", ");

const kirtans = LEVEL_1_KIRTANS.map((kirtan, index) => {
  const meaning = kirtan.glossary.map(([word, sense]) => `${word}: ${sense}`).join(" ");
  const quality = kirtan.originalKey.endsWith("m") ? "Minor" : "Major";
  const values = [kirtan.id, kirtan.id, kirtan.title, "Beginner", kirtan.deity, kirtan.originalKey, kirtan.originalKey, quality, "", kirtan.listenFor, meaning];
  return `(${values.map(text).join(", ")}, ${kirtan.id === "ganapati-bappa-morya"}, true, ${index + 1})`;
});

const lyrics = LEVEL_1_KIRTANS.flatMap((kirtan) =>
  kirtan.sections
    .flatMap((section) => section.lines.map((line) => ({ section, line })))
    .map(({ section, line }, index) =>
      `(${text(kirtan.id)}, ${index + 1}, ${text(section.label)}, ${text(JSON.stringify(parseKirtanLine(line)))}::jsonb)`),
);

const chords = LEVEL_1_KIRTANS.flatMap((kirtan) => kirtan.chords.map((chord, index) => `(${text(kirtan.id)}, ${text(chord)}, ${index + 1})`));

writeFileSync(
  "supabase_level_1_kirtans.sql",
  `-- The 11 kirtans of Level 1 with the words, chords and original keys of the book.
-- Written by scripts/kirtans-to-sql.mjs; do not edit by hand. Run in Supabase Dashboard -> SQL Editor. Safe to run again.
-- My Library uses these rows. The older kirtans are hidden, not deleted, because students may have arrangements of them.
begin;

-- Level 2 kirtans, added in admin, stay as they are.
update public.kirtans as k set is_published = false
where id not in (${ids}) and coalesce(to_jsonb(k)->>'course_id', 'recorded-bhakti-foundation') = 'recorded-bhakti-foundation';

insert into public.kirtans (id, slug, title, level, deity_category, original_key, learning_key, scale_type, tempo, description, meaning, is_public_preview, is_published, sort_order)
values
${kirtans.join(",\n")}
on conflict (id) do update set
  slug = excluded.slug, title = excluded.title, level = excluded.level, deity_category = excluded.deity_category,
  original_key = excluded.original_key, learning_key = excluded.learning_key, scale_type = excluded.scale_type, tempo = excluded.tempo,
  description = excluded.description, meaning = excluded.meaning, is_public_preview = excluded.is_public_preview,
  is_published = excluded.is_published, sort_order = excluded.sort_order;

delete from public.kirtan_lyrics where kirtan_id in (${ids});
insert into public.kirtan_lyrics (kirtan_id, line_order, stanza_label, segments)
values
${lyrics.join(",\n")};

delete from public.kirtan_chords where kirtan_id in (${ids});
insert into public.kirtan_chords (kirtan_id, chord_symbol, sort_order)
values
${chords.join(",\n")};

commit;
`,
);
console.log(`Wrote ${LEVEL_1_KIRTANS.length} kirtans, ${lyrics.length} lines.`);
