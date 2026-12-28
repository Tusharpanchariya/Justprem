import type { KirtanRecord } from "@/lib/student/catalogData";
import { transposeChordSymbol } from "@/lib/student/musicTheory";

/** A chord in a student's own song: the line, and the letter it stands above. Older songs only know the line. */
export type ChordCue = { line: number; chord: string; at?: number };

/** Every chord name the editor and the import understand, for example C, F#m, G7, Dsus4 or C/E. */
const CHORD = /^[A-G](?:#|♯|b|♭)?(?:maj|min|m|dim|aug|sus)?(?:2|4|5|6|7|9|11|13)?(?:\/[A-G](?:#|♯|b|♭)?)?$/i;

export function readChord(raw: string): string | null {
  const chord = raw.trim().replace(/♯/g, "#").replace(/♭/g, "b");
  return CHORD.test(chord) ? chord[0].toUpperCase() + chord.slice(1) : null;
}

/** "[C]Om Gan [G]Ganapataye" becomes the words, with each chord above its letter. */
export function parseChordSheet(source: string) {
  const cues: ChordCue[] = [];
  const lyrics = source
    .split(/\r?\n/)
    .map((sourceLine, line) => {
      let text = "";
      let last = 0;
      for (const match of sourceLine.matchAll(/\[([^\]]+)\]/g)) {
        const chord = readChord(match[1]);
        if (!chord) continue;
        text += sourceLine.slice(last, match.index);
        last = match.index + match[0].length;
        cues.push({ line, chord, at: text.length });
      }
      return (text + sourceLine.slice(last)).trimEnd();
    })
    .join("\n");
  const root = cues[0]?.chord.match(/^[A-G][#b]?m?(?!aj)/)?.[0];
  return { lyrics, cues, suggestedKey: root ?? "C" };
}

/** One letter is about this wide, measured in the size of the letters. Moved chords are kept in that size. */
const LETTER_WIDTH = 0.45;

export type SongLine = {
  line: { line_order: number; segments: { chord?: string; text: string }[] };
  /** Where each chord sits, in the same measure as the Kirtan Guide. */
  positions: Record<string, number>;
  /** The first letter and the chord of each word. */
  words: { start: number; cue: number | null }[];
};

/** The song as lines of words with their chords, ready for the sheet of the Kirtan Guide. */
export function songLines(lyrics: string, cues: ChordCue[]): SongLine[] {
  return lyrics.split("\n").map((text, line_order) => {
    const words: { text: string; start: number; cue: number | null; at: number }[] = [...text.matchAll(/\S+/g)].map((match) => ({ text: match[0], start: match.index, cue: null, at: match.index }));
    const own = cues.flatMap((cue, index) => (cue.line === line_order ? [{ index, at: cue.at }] : []));
    own
      .map((cue, place) => ({ ...cue, at: Math.min(cue.at ?? words[place]?.start ?? text.length, text.length) }))
      .sort((a, b) => a.at - b.at)
      .forEach(({ index, at }) => {
        const place = Math.max(0, words.findLastIndex((word) => word.start <= at));
        const word = words[place];
        if (word && word.cue === null) return void Object.assign(word, { cue: index, at });
        // A second chord above the same word begins its own part of the word.
        const cut = word && at > word.at ? Math.min(at - word.start, word.text.length) : (word?.text.length ?? 0);
        words.splice(place + 1, 0, { text: word ? word.text.slice(cut) : "", start: at, cue: index, at });
        if (word) word.text = word.text.slice(0, cut);
      });
    return {
      line: { line_order, segments: words.map((word) => ({ text: word.text, ...(word.cue === null ? {} : { chord: cues[word.cue].chord }) })) },
      positions: Object.fromEntries(words.map((word, index) => [`${line_order}:${index}`, (word.at - word.start) * LETTER_WIDTH])),
      words: words.map(({ start, cue }) => ({ start, cue })),
    };
  });
}

/** Writes the chords a student moved back into the song. */
export function placeCues(lines: SongLine[], lyrics: string, cues: ChordCue[], moved: Record<string, number>): ChordCue[] {
  const texts = lyrics.split("\n");
  const next = [...cues];
  for (const [key, offset] of Object.entries(moved)) {
    const [line, index] = key.split(":").map(Number);
    const word = lines[line]?.words[index];
    if (!word || word.cue === null) continue;
    next[word.cue] = { ...cues[word.cue], at: Math.min(Math.max(0, word.start + Math.round(offset / LETTER_WIDTH)), texts[line].length) };
  }
  return next;
}

export const transposeCues = (cues: ChordCue[], semitones: number): ChordCue[] =>
  cues.map((cue) => ({ ...cue, chord: transposeChordSymbol(cue.chord, semitones) }));

/** When the words change, a chord stays with its letter: typing before it moves it along. */
export function moveCuesWithText(before: string, after: string, cues: ChordCue[]): ChordCue[] {
  if (before === after) return cues;
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let endBefore = before.length;
  let endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore -= 1;
    endAfter -= 1;
  }
  const lineStarts = (text: string) => text.split("\n").reduce<number[]>((all, line) => [...all, all[all.length - 1] + line.length + 1], [0]);
  const startsBefore = lineStarts(before);
  const startsAfter = lineStarts(after);
  return cues.flatMap((cue) => {
    if (startsBefore[cue.line] === undefined || cue.line >= startsBefore.length - 1) return [];
    const place = startsBefore[cue.line] + (cue.at ?? 0);
    // Its own letters were deleted: the chord goes with them.
    if (place > start && place < endBefore) return [];
    const moved = place >= endBefore && place !== start ? place + (endAfter - endBefore) : place;
    let line = 0;
    while (line + 1 < startsAfter.length - 1 && startsAfter[line + 1] <= moved) line += 1;
    return [{ ...cue, line, ...(cue.at === undefined ? {} : { at: moved - startsAfter[line] }) }];
  });
}

/** A personal copy of a kirtan in the student's key, with the chords where the student put them. */
export function kirtanToSong(kirtan: Pick<KirtanRecord, "lyrics">, semitones: number, positions: Record<string, number> = {}) {
  const cues: ChordCue[] = [];
  const lyrics = kirtan.lyrics.map((line, lineIndex) => {
    let text = "";
    line.segments.forEach((segment, index) => {
      if (text) text += " ";
      if (segment.chord) {
        const moved = Math.round((positions[`${line.line_order}:${index}`] ?? 0) / LETTER_WIDTH);
        cues.push({ line: lineIndex, chord: transposeChordSymbol(segment.chord, semitones), at: Math.max(0, text.length + moved) });
      }
      text += segment.text;
    });
    return text;
  });
  return {
    lyrics: lyrics.join("\n"),
    cues: cues.map((cue) => ({ ...cue, at: Math.min(cue.at ?? 0, lyrics[cue.line].length) })),
  };
}
