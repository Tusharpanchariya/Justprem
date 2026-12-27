/**
 * The 11 kirtans of Level 1, copied from the book "Sound of Devotion · The Kirtans".
 * Words, chords and original key are exactly those of the lyric sheets. Black keys are written as sharps.
 *
 * In `lines`, a chord in brackets sits above the words that follow it. Words with "|" and no chord keep the chord before.
 * After a change, run `node scripts/kirtans-to-sql.mjs` to refresh the SQL file for the database.
 */
export type KirtanSection = { label: string; repeat: string; lines: string[] };

export type Level1Kirtan = {
  id: string;
  /** Lesson number as in the lesson PDFs. */
  number: string;
  title: string;
  bookTitle: string;
  deity: string;
  originalKey: string;
  chords: string[];
  sections: KirtanSection[];
  listenFor: string;
  glossary: [word: string, meaning: string][];
};

export const LEVEL_1_KIRTANS: Level1Kirtan[] = [
  {
    id: "namah-sri-vitthala",
    number: "5.01",
    title: "Namah Sri Vitthala",
    bookTitle: "Sri Vitthala Giridhari",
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
    id: "mahadev-shambho",
    number: "5.02",
    title: "Mahadev Shambho",
    bookTitle: "Shiva Shiva Shambho",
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
    id: "radhe-radhe-govinda",
    number: "5.03",
    title: "Radhe Radhe Govinda",
    bookTitle: "Radhe Radhe Govinda",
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
    number: "5.04",
    title: "Om Siddhi Buddhi",
    bookTitle: "Siddhi Buddhi",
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
    id: "narayani-narayani",
    number: "5.05",
    title: "Narayani Narayani",
    bookTitle: "Om Namo Narayani",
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
    id: "guru-dev-namo",
    number: "5.06",
    title: "Guru Dev Guru Dev Namo",
    bookTitle: "Om Namo Gurudev Namo",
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
    id: "om-mata-kali",
    number: "5.07",
    title: "Om Mata Kali",
    bookTitle: "Om Mata Kali",
    deity: "Kali · Mother of time",
    originalKey: "Cm",
    chords: ["Cm", "A#", "D#", "D#/A#"],
    sections: [
      { label: "Part 01", repeat: "Sing twice", lines: ["[Cm]Om Mata Kali", "[A#]Kali Durge [Cm]Maa"] },
      { label: "Part 02", repeat: "Sing twice", lines: ["[Cm]Om [D#]Mata Kali", "[A#]Kali Durge [Cm]Maa"] },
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
    id: "ganapati-bappa-morya",
    number: "5.08",
    title: "Ganapati Bappa Morya",
    bookTitle: "Om Gan Ganpataye",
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
    number: "5.09",
    title: "Sitaram, Sitaram",
    bookTitle: "Shri Ram Jai Ram",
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
    number: "5.10",
    title: "Aadi Parashakti Maa",
    bookTitle: "Jagadambe Maa",
    deity: "Durga · Mother of the universe",
    originalKey: "Cm",
    chords: ["Cm", "A#", "D#"],
    sections: [
      {
        label: "Jagadambe",
        repeat: "Sing twice",
        lines: ["[Cm]Jagadambe Maa, [A#]Jai-Jai Maa", "[A#]Jaga- [D#]dambe [A#]Maa, |Jai-Jai [Cm]Maa"],
      },
      { label: "Aadi Parashakti", repeat: "Sing twice", lines: ["[Cm]Aadi [A#]Parashakti Maa", "[Cm]Aadi [A#]Parashakti Maa"] },
      { label: "Jai Jai Maa", repeat: "Ending", lines: ["[Cm]Jai [A#]Jai [D#]Maa", "[A#]Jai Jai [Cm]Maa"] },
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
    id: "hare-krishna",
    number: "5.11",
    title: "Hare Krishna",
    bookTitle: "Hare Krishna",
    deity: "Krishna & Rama · The Maha Mantra",
    originalKey: "Am",
    chords: ["Am", "G", "C", "F"],
    sections: [
      {
        label: "Melody 01",
        repeat: "Once",
        lines: [
          "[Am]Hare [G]Krishna [C]Hare [F]Krishna…",
          "[G]Krishna Krishna [Am]Hare Hare",
          "[Am]Hare [G]Rama [C]Hare [F]Rama…",
          "[G]Rama Rama Hare [Am]Hare",
        ],
      },
      {
        label: "Melody 02",
        repeat: "Sing twice",
        lines: [
          "[C]Hare [F]Krishna… [G]aa",
          "Krishna Krishna [F]Hare [G]Hare… [Am]ee",
          "[C]Hare [F]Rama… [G]aa",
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
