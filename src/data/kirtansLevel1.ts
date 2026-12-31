/**
 * The 11 kirtans of Level 1, copied from the book "Sound of Devotion · The Kirtans".
 * Names, order, words, chords and original key are exactly those of the book. Black keys are written as sharps.
 *
 * In `lines`, a chord in brackets sits above the words that follow it. Words with "|" and no chord keep the chord before.
 * After a change, run `node scripts/kirtans-to-sql.mjs` to refresh the SQL file for the database.
 */
export type KirtanSection = { label: string; repeat: string; lines: string[] };

export type Level1Kirtan = {
  id: string;
  /** The lesson with its video. This never changes, so progress, video and thumbnail stay with the kirtan. */
  lessonId: string;
  /** Its place in the book, shown to students. */
  number: string;
  title: string;
  /** The name on the website until December 2026, so a search still finds it. */
  formerTitle?: string;
  deity: string;
  originalKey: string;
  chords: string[];
  sections: KirtanSection[];
  listenFor: string;
  glossary: [word: string, meaning: string][];
};

export const LEVEL_1_KIRTANS: Level1Kirtan[] = [
  {
    id: "ganapati-bappa-morya",
    lessonId: "5.8",
    number: "5.1",
    title: "Om Gan Ganpataye",
    formerTitle: "Ganapati Bappa Morya",
    deity: "Ganesha",
    originalKey: "D#",
    chords: ["D#", "A#", "G#", "Cm"],
    sections: [
      {
        label: "Melody 01",
        repeat: "Sing twice",
        lines: [
          "[D#]Om Gan Ganpataye |Namo Namah",
          "[D#]Shri Siddhivinayak [A#]Namo Namah",
          "[A#]Ashta Vinayak |Namo Namah",
          "[G#]Ganapati [A#]Bappa [D#]Morya",
        ],
      },
      {
        label: "Melody 02",
        repeat: "Sing twice",
        lines: [
          "[D#]Om Gan Ganpataye [Cm]Namo Namah",
          "[Cm]Shri Siddhivinayak [D#]Namo Namah",
          "[D#]Ashta Vinayak [A#]Namo Namah",
          "[G#]Ganapati [A#]Bappa [D#]Morya",
        ],
      },
    ],
    listenFor: "Melody 02 brings in C minor, which gives the same words a softer colour.",
    glossary: [
      ["Om", "The sacred opening sound."],
      ["Gan", "Ganesha’s seed sound (Gam)."],
      ["Ganpataye", "To Ganapati, Lord of all beings."],
      ["Namo Namah", "I bow again and again."],
      ["Siddhivinayak", "Ganesha who grants success."],
      ["Ashta Vinayak", "The eight sacred forms of Ganesha."],
      ["Bappa Morya", "A joyful cry: “Hail, beloved Ganesha!”"],
    ],
  },
  {
    id: "sitaram-sitaram",
    lessonId: "5.9",
    number: "5.2",
    title: "Shri Ram Jai Ram",
    formerTitle: "Sitaram, Sitaram",
    deity: "Sita & Rama",
    originalKey: "C",
    chords: ["C", "G", "F"],
    sections: [
      { label: "Shri Ram", repeat: "Sing twice", lines: ["[C]Shri Ram, Jai Ram [G]Jai-Jai Ram", "[F]Shri Ram, Jai Ram [C]Jai-Jai Ram"] },
      {
        label: "Sita Ram",
        repeat: "Sing twice",
        lines: ["[C]Sitaram, Sitaram, Sita", "[G]Ram, Sitaram, Sita", "[F]Ram, Sitaram, Sita", "[C]Ram, Sitaram"],
      },
    ],
    listenFor: "Both parts use the same four-step cycle: C, G, F, back to C. The chord always changes on “Ram”.",
    glossary: [
      ["Shri", "Auspicious, revered."],
      ["Ram", "Rama, hero of the Ramayana."],
      ["Jai", "Victory, glory: “Glory to Rama!”"],
      ["Sita", "Rama’s beloved, also called Janaki."],
    ],
  },
  {
    id: "aadi-parashakti-maa",
    lessonId: "5.10",
    number: "5.3",
    title: "Jagadambe Maa",
    formerTitle: "Aadi Parashakti Maa",
    deity: "Durga · Mother of the universe",
    originalKey: "Cm",
    chords: ["Cm", "A#", "D#"],
    sections: [
      {
        label: "Jagadambe",
        repeat: "Sing twice",
        lines: ["[Cm]Jagadambe Maa, [A#]Jai-Jai Maa", "[A#]Jaga- [D#]dambe [A#]Maa, |Jai-Jai [Cm]Maa"],
      },
      { label: "Aadi Parashakti", repeat: "Sing twice", lines: ["[Cm]Aadi Parashakti [A#]Maa", "[A#]Aadi Parashakti [Cm]Maa"] },
      { label: "Jai Jai Maa", repeat: "Ending", lines: ["[Cm]Jai Jai Maa, |Jai Jai Maa", "[Cm]Jai Jai [A#]Maa", "[A#]Jai Jai [D#]Maa, |Jai Jai [A#]Maa", "[A#]Jai Jai [Cm]Maa"] },
    ],
    listenFor: "The D♯ in this song is played in 2nd inversion (A♯ at the bottom), so your hand barely moves from A♯ major.",
    glossary: [
      ["Jagadambe", "Mother of the universe."],
      ["Maa", "Mother, a loving address."],
      ["Jai", "Glory, victory."],
      ["Aadi Parashakti", "The first, supreme creative power."],
    ],
  },
  {
    id: "guru-dev-namo",
    lessonId: "5.6",
    number: "5.4",
    title: "Om Namo Gurudev Namo",
    formerTitle: "Guru Dev Guru Dev Namo",
    deity: "The teacher within",
    originalKey: "C",
    chords: ["C", "F", "G"],
    sections: [
      { label: "Om Namo", repeat: "Sing twice", lines: ["[C]Om [F]Namo", "[C]Guru- [G]dev [C]Namo"] },
      { label: "Gurudev", repeat: "Sing twice", lines: ["[C]Gurudev, [G]Gurudev [F]Namo", "[C]Gurudev, [G]Gurudev [C]Namo"] },
      { label: "Return", repeat: "Once to close", lines: ["[C]Om [F]Namo", "[C]Guru- [G]dev [C]Namo"] },
    ],
    listenFor: "Listen for the one difference in the Gurudev lines: the first ends on F, the second comes home to C.",
    glossary: [
      ["Om / Ong", "The creative sound of all that is."],
      ["Namo", "I bow, with humility."],
      ["Guru", "The one who leads from darkness to light."],
      ["Dev", "Divine, luminous."],
    ],
  },
  {
    id: "mahadev-shambho",
    lessonId: "5.2",
    number: "5.5",
    title: "Shiva Shiva Shambho",
    formerTitle: "Mahadev Shambho",
    deity: "Shiva · Mahadev",
    originalKey: "Dm",
    chords: ["Dm", "F", "C", "A#"],
    sections: [
      { label: "Main melody", repeat: "Sing twice", lines: ["[Dm]Shiva Shiva Shiva [F]Shambho", "[C]Mahadev [Dm]Shambho"] },
      { label: "Higher melody", repeat: "Sing twice", lines: ["[Dm]Mahadev [A#]Shambho", "[C]Mahadev [Dm]Shambho"] },
      { label: "Main melody", repeat: "Once to close", lines: ["[Dm]Shiva Shiva Shiva [F]Shambho", "[C]Mahadev [Dm]Shambho"] },
    ],
    listenFor: "In the video F major is played high (F–A–C above middle C), right next to D minor: only your thumb and little finger move.",
    glossary: [
      ["Shiva", "The auspicious one."],
      ["Shambho", "Source of joy and goodness."],
      ["Mahadev", "The great god, a loving name of Shiva."],
    ],
  },
  {
    id: "om-mata-kali",
    lessonId: "5.7",
    number: "5.6",
    title: "Om Mata Kali",
    deity: "Kali · Mother of time",
    originalKey: "Cm",
    chords: ["Cm", "A#", "D#", "D#/A#"],
    sections: [
      { label: "Part 01", repeat: "Sing twice", lines: ["[Cm]Om Mata Kali", "[A#]Kali Durge [Cm]Maa"] },
      { label: "Part 02", repeat: "Sing twice", lines: ["[Cm]Om Mata [D#]Kali", "[A#]Kali Durge [Cm]Maa"] },
      { label: "Shri Maa refrain", repeat: "Sing twice", lines: ["[Cm]Shri Maa, [A#]Shri Maa, [D#/A#]Shri Maa, [Cm]Shri Maa"] },
      { label: "Part 01", repeat: "Once to close", lines: ["[Cm]Om Mata Kali", "[A#]Kali Durge [Cm]Maa"] },
    ],
    listenFor: "D♯ appears in two shapes: high (D♯–G–A♯) in Part 02, and in 2nd inversion (A♯–D♯–G) in the refrain. Both are D♯ major.",
    glossary: [
      ["Om Mata", "Om, Mother."],
      ["Kali", "The Mother of time and transformation."],
      ["Durge", "O Durga, the protector."],
      ["Shri Maa", "Revered, radiant Mother."],
    ],
  },
  {
    id: "narayani-narayani",
    lessonId: "5.5",
    number: "5.7",
    title: "Om Namo Narayani",
    formerTitle: "Narayani Narayani",
    deity: "Narayani · The Divine Mother",
    originalKey: "G",
    chords: ["G", "D", "C"],
    sections: [
      { label: "Part A", repeat: "Sing twice", lines: ["[G]Om Namo [D]Narayani [G]Om"] },
      { label: "Part B", repeat: "Sing twice", lines: ["[G]Om Namo [C]Narayani [G]O-o-o Om"] },
      { label: "Part C", repeat: "Twice, then the last line", lines: ["[C]Narayani [G]Narayani", "[C]Narayani [G]O-o-o Om"] },
      { label: "Part D", repeat: "Sing twice", lines: ["[G]Devi [D]Mangalam", "[G]Devi [D]Sharanam"] },
      { label: "Close", repeat: "Once", lines: ["[C]Narayani [G]O-o-o Om"] },
    ],
    listenFor: "G is home. D and C are short visits: every phrase returns to G.",
    glossary: [
      ["Om Namo", "Om, I bow."],
      ["Narayani", "The Divine Mother, consort of Narayana."],
      ["Devi Mangalam", "Goddess, you are blessing."],
      ["Devi Sharanam", "Goddess, you are my refuge."],
    ],
  },
  {
    id: "namah-sri-vitthala",
    lessonId: "5.1",
    number: "5.8",
    title: "Sri Vitthala Giridhari",
    formerTitle: "Namah Sri Vitthala",
    deity: "Vitthala · Krishna who lifts the mountain",
    originalKey: "Dm",
    chords: ["Dm", "A#", "C"],
    sections: [
      { label: "The chant", repeat: "Sing four times", lines: ["[Dm]Sri Vitthala [A#]Giridhari", "[C]Parabrahmane [Dm]Namah"] },
    ],
    listenFor: "Each chord changes just as its word begins. Let “Namah” settle on D minor before you start again.",
    glossary: [
      ["Sri Vitthala", "Revered Vitthala, Krishna of Pandharpur."],
      ["Giridhari", "The one who holds the mountain."],
      ["Parabrahmane", "To the Supreme Reality."],
      ["Namah", "I bow."],
    ],
  },
  {
    id: "radhe-radhe-govinda",
    lessonId: "5.3",
    number: "5.9",
    title: "Radhe Radhe Govinda",
    deity: "Radha & Govinda",
    originalKey: "Cm",
    chords: ["Cm", "A#", "G#", "D#"],
    sections: [
      { label: "Melody 01", repeat: "Sing twice", lines: ["[Cm]Radhe Radhe Govinda", "[A#]Govinda [G#]Radhe [Cm]…"] },
      { label: "Melody 02", repeat: "Sing twice", lines: ["[Cm]Radhe Radhe [D#]Govinda", "Govinda [G#]Radhe [Cm]…"] },
      { label: "Melody 03", repeat: "Sing twice", lines: ["[Cm]Radhe [D#]Radhe [A#]Govinda [Cm]Govinda"] },
      { label: "Melody 01", repeat: "Once to close", lines: ["[Cm]Radhe Radhe Govinda", "[A#]Govinda [G#]Radhe [Cm]…"] },
    ],
    listenFor: "Every melody ends back on C minor. Melody 03 is the slowest: one chord for each name.",
    glossary: [
      ["Radhe", "O Radha, the heart of divine love."],
      ["Govinda", "Krishna, the one who brings joy and protects."],
    ],
  },
  {
    id: "om-siddhi-buddhi",
    lessonId: "5.4",
    number: "5.10",
    title: "Siddhi Buddhi",
    formerTitle: "Om Siddhi Buddhi",
    deity: "Mahalakshmi",
    originalKey: "C",
    chords: ["C", "G", "Am", "F"],
    sections: [
      {
        label: "Verse",
        repeat: "Sing twice",
        lines: ["[C]Om Siddhi Buddhi Prade Devi", "[G]Bhukti Mukti Pradayini", "[Am]Mantra Murte Sada Devi", "[F]Mahalakshmi [C]Namostute"],
      },
      { label: "Jai Maa", repeat: "Sing twice", lines: ["[C]Jai Maa, [G]Jai Maa, [Am]Jai Maa", "[F]Mahalakshmi [C]Namostute"] },
    ],
    listenFor: "Verse and refrain share one cycle: C, G, Am, F, C. Learn it once and both parts are yours.",
    glossary: [
      ["Siddhi · Buddhi", "Accomplishment and wisdom."],
      ["Prade Devi", "Goddess who grants them."],
      ["Bhukti · Mukti", "Joy in this life, and liberation."],
      ["Mantra Murte", "Whose form is mantra."],
      ["Namostute", "I bow to you."],
      ["Jai Maa", "Glory to the Mother."],
    ],
  },
  {
    id: "hare-krishna",
    lessonId: "5.11",
    number: "5.11",
    title: "Hare Krishna",
    deity: "Krishna & Rama · The Maha Mantra",
    originalKey: "Am",
    chords: ["Am", "G", "C", "F"],
    sections: [
      {
        label: "Melody 01",
        repeat: "Once",
        lines: [
          "[Am]Hare [G]Krishna [C]Hare Krishna… [F]aa",
          "[G]Krishna Krishna [Am]Hare Hare",
          "[Am]Hare [G]Rama [C]Hare Rama… [F]aa",
          "[G]Rama Rama Hare [Am]Hare",
        ],
      },
      {
        label: "Melody 02",
        repeat: "Sing twice",
        lines: [
          "[C]Hare Krishna [F]Hare Krishna… [G]aa",
          "Krishna Krishna [F]Hare [G]Hare… [Am]ee",
          "[C]Hare Rama [F]Hare Rama… [G]aa",
          "Rama Rama [F]Hare [G]Hare [Am]·",
        ],
      },
      {
        label: "Melody 03 · Calm",
        repeat: "Once to close",
        lines: [
          "[Am]Hare Krishna Hare Krishna…",
          "[G]Krishna Krishna Hare [Am]Hare",
          "[Am]Hare Rama Hare Rama…",
          "[G]Rama Rama Hare [Am]Hare",
        ],
      },
    ],
    listenFor: "Melody 02, second time: the video stays on Am for the first “Hare Rama” before moving to F.",
    glossary: [
      ["Hare", "A call to Radha, the divine energy of love."],
      ["Krishna", "The all-attractive one."],
      ["Rama", "The one who gives joy."],
    ],
  },
];

/** "[Dm]Sri Vitthala [A#]Giridhari" becomes its words, each with the chord above it. */
export const parseKirtanLine = (line: string): { chord?: string; text: string }[] =>
  [...line.matchAll(/(?:\[([^\]]+)\]|\|)?([^[|]+)/g)].map(([, chord, text]) => ({ ...(chord ? { chord } : {}), text: text.trim() }));
