import type { KirtanRecord } from "@/lib/student/catalogData";
import { parseChordSheet, songLines } from "@/lib/student/songText";

export type KirtanLyricRow = { line_order: number; stanza_label: string; segments: KirtanRecord["lyrics"][number]["segments"] };

/**
 * A kirtan as the team types it: a line with # begins a part, a chord stands in [ ] before its word.
 *   # Verse · 2 times
 *   [C]Jaya [G]Radhe
 */
export function readKirtanText(source: string): KirtanLyricRow[] {
  let label = "Verse";
  const rows: KirtanLyricRow[] = [];
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.trimStart().startsWith("#")) {
      label = line.replace(/^\s*#+\s*/, "").trim().slice(0, 120) || "Verse";
      continue;
    }
    const { lyrics, cues } = parseChordSheet(line);
    rows.push({ line_order: rows.length + 1, stanza_label: label, segments: songLines(lyrics, cues)[0].line.segments });
  }
  return rows;
}

export function writeKirtanText(rows: KirtanLyricRow[]) {
  let label = "";
  return [...rows]
    .sort((a, b) => a.line_order - b.line_order)
    .flatMap((row) => {
      const words = row.segments.map((segment) => `${segment.chord ? `[${segment.chord}]` : ""}${segment.text}`).join(" ");
      if (row.stanza_label === label) return [words];
      const first = !label;
      label = row.stanza_label;
      return first ? [`# ${label}`, words] : ["", `# ${label}`, words];
    })
    .join("\n");
}
