/**
 * Musician-Validated Indian Classical Taal Library
 *
 * Implements the 6 primary classical thekas and devotional variations:
 * 1. Keherwa (8 Matras)  : Dha Ge Na Ti | Na Ka Dhi Na
 * 2. Dadra (6 Matras)    : Dha Dhin Na | Dha Tin Na
 * 3. Teentaal (16 Matras): Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
 * 4. Rupak (7 Matras)    : Tin Tin Na | Dhin Na | Dhin Na
 * 5. Jhaptaal (10 Matras): Dhi Na | Dhi Dhi Na | Ti Na | Dhi Dhi Na
 * 6. Ektaal (12 Matras)  : Dhin Dhin | Dha Ge | Tirakita | Tu Na | Kat Ta | Dha Ge
 */

export interface TablaSubdivisionEvent {
  subdivision: number; // 0.0 = on beat, 0.5 = half beat, 0.25/0.75 = quarter beat
  bol: string;
  sampleKey?: string;
  dayanSample?: string;
  bayanSample?: string;
  combinedSample?: string;
  velocity: number; // 0.4 to 1.3
  accent?: "sam" | "taali" | "khali" | "normal";
  dampenBayan?: boolean;
}

export interface MatraDefinition {
  matra: number; // 1-indexed (1 to totalMatras)
  displayBol: string;
  type: "sam" | "taali" | "khali" | "matra";
  marker: string; // "X", "2", "3", "4", "0", or ""
  vibhagIndex: number;
  events: TablaSubdivisionEvent[];
}

export interface TaalVariation {
  id: string;
  name: string;
  tag: string;
  description: string;
  matras: MatraDefinition[];
}

export interface TaalPattern {
  id: string;
  name: string;
  devanagari: string;
  totalMatras: number;
  vibhags: number[];
  vibhagStructure: string;
  description: string;
  tempoRange: { min: number; max: number; default: number };
  variations: TaalVariation[];
  bols: {
    matra: number;
    bol: string;
    sampleKey: string;
    type: "sam" | "taali" | "khali" | "matra";
    marker: string;
    vibhagIndex: number;
    isVibhagStart: boolean;
    accentWeight: number;
  }[];
}

// --------------------------------------------------------------------------
// 1. KEHERWA (8 Matras · 4 + 4)
// Classical Theka: Dha Ge Na Ti | Na Ka Dhi Na
// --------------------------------------------------------------------------
const keherwaClassicalMatras: MatraDefinition[] = [
  {
    matra: 1,
    displayBol: "Dhā",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.2, accent: "sam" },
    ],
  },
  {
    matra: 2,
    displayBol: "Ge",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Ge", bayanSample: "ge", velocity: 0.9, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
  {
    matra: 4,
    displayBol: "Ti",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Ti", dayanSample: "ti", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 5,
    displayBol: "Nā",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "ta", velocity: 0.9, accent: "khali", dampenBayan: true },
    ],
  },
  {
    matra: 6,
    displayBol: "Ka",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Ka", bayanSample: "ke", velocity: 0.75, accent: "normal", dampenBayan: true },
    ],
  },
  {
    matra: 7,
    displayBol: "Dhī",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.0, accent: "normal" },
    ],
  },
  {
    matra: 8,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
];

// Bhajani Devotional Theka: The swinging temple rhythm for harmonium kirtans
const keherwaBhajaniMatras: MatraDefinition[] = [
  {
    matra: 1,
    displayBol: "Dhā-Tin",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.25, accent: "sam" },
      { subdivision: 0.5, bol: "Tin", dayanSample: "tin", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 2,
    displayBol: "- Tā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.5, bol: "Tā", dayanSample: "ta", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Tā-Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "normal" },
      { subdivision: 0.5, bol: "Tin", dayanSample: "tin", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 4,
    displayBol: "Dhā-Ge",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" },
      { subdivision: 0.5, bol: "Ge", bayanSample: "ge", velocity: 0.9, accent: "normal" },
    ],
  },
  {
    matra: 5,
    displayBol: "Tā-Tin",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "khali", dampenBayan: true },
      { subdivision: 0.5, bol: "Tin", dayanSample: "tin", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 6,
    displayBol: "- Tā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.5, bol: "Tā", dayanSample: "ta", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 7,
    displayBol: "Tā-Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "normal" },
      { subdivision: 0.5, bol: "Tin", dayanSample: "tin", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 8,
    displayBol: "Dhā-Ge",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" },
      { subdivision: 0.5, bol: "Ge", bayanSample: "ge", velocity: 0.9, accent: "normal" },
    ],
  },
];

// Qawwali / Ghazal Prakar: Continuous half-matras
const keherwaPrakarMatras: MatraDefinition[] = [
  {
    matra: 1,
    displayBol: "Dhā-Ge",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.2, accent: "sam" },
      { subdivision: 0.5, bol: "Ge", bayanSample: "ge", velocity: 0.85, accent: "normal" },
    ],
  },
  {
    matra: 2,
    displayBol: "Nā-Ti",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
      { subdivision: 0.5, bol: "Ti", dayanSample: "ti", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Nā-Ka",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
      { subdivision: 0.5, bol: "Ka", bayanSample: "ke", velocity: 0.7, accent: "normal", dampenBayan: true },
    ],
  },
  {
    matra: 4,
    displayBol: "Dhī-Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.0, accent: "normal" },
      { subdivision: 0.5, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 5,
    displayBol: "Tā-Ge",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "khali", dampenBayan: true },
      { subdivision: 0.5, bol: "Ge", bayanSample: "ge", velocity: 0.85, accent: "normal" },
    ],
  },
  {
    matra: 6,
    displayBol: "Nā-Ti",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
      { subdivision: 0.5, bol: "Ti", dayanSample: "ti", velocity: 0.75, accent: "normal" },
    ],
  },
  {
    matra: 7,
    displayBol: "Nā-Ka",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
      { subdivision: 0.5, bol: "Ka", bayanSample: "ke", velocity: 0.7, accent: "normal", dampenBayan: true },
    ],
  },
  {
    matra: 8,
    displayBol: "Dhī-Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.0, accent: "normal" },
      { subdivision: 0.5, bol: "Nā", dayanSample: "na", velocity: 0.8, accent: "normal" },
    ],
  },
];

// --------------------------------------------------------------------------
// 2. DADRA (6 Matras · 3 + 3)
// Classical Theka: Dha Dhin Na | Dha Tin Na
// --------------------------------------------------------------------------
const dadraClassicalMatras: MatraDefinition[] = [
  {
    matra: 1,
    displayBol: "Dhā",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.2, accent: "sam" },
    ],
  },
  {
    matra: 2,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
  {
    matra: 4,
    displayBol: "Dhā",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 0.95, accent: "khali" },
    ],
  },
  {
    matra: 5,
    displayBol: "Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tin", dayanSample: "tin", velocity: 0.9, accent: "normal", dampenBayan: true },
    ],
  },
  {
    matra: 6,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
];

// Bhajani Dadra: Devotional 6/8 swing
const dadraBhajaniMatras: MatraDefinition[] = [
  {
    matra: 1,
    displayBol: "Dhā-Ti",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.25, accent: "sam" },
      { subdivision: 0.5, bol: "Ti", dayanSample: "ti", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 2,
    displayBol: "Dhā-Ge",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" },
      { subdivision: 0.5, bol: "Ge", bayanSample: "ge", velocity: 0.9, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
  {
    matra: 4,
    displayBol: "Tā-Ti",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "khali", dampenBayan: true },
      { subdivision: 0.5, bol: "Ti", dayanSample: "ti", velocity: 0.8, accent: "normal" },
    ],
  },
  {
    matra: 5,
    displayBol: "Tā-Ka",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.85, accent: "normal" },
      { subdivision: 0.5, bol: "Ka", bayanSample: "ke", velocity: 0.75, accent: "normal", dampenBayan: true },
    ],
  },
  {
    matra: 6,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.85, accent: "normal" },
    ],
  },
];

// --------------------------------------------------------------------------
// 3. TEENTAAL (16 Matras · 4 + 4 + 4 + 4)
// Classical Theka: Dha Dhin Dhin Dha | Dha Dhin Dhin Dha | Dha Tin Tin Ta | Ta Dhin Dhin Dha
// --------------------------------------------------------------------------
const teentaalClassicalMatras: MatraDefinition[] = [
  // Vibhag 1: Sam 1
  {
    matra: 1,
    displayBol: "Dhā",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.2, accent: "sam" }],
  },
  {
    matra: 2,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 3,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 4,
    displayBol: "Dhā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" }],
  },

  // Vibhag 2: Taali 2 (5 to 8)
  {
    matra: 5,
    displayBol: "Dhā",
    type: "taali",
    marker: "2",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.1, accent: "taali" }],
  },
  {
    matra: 6,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 7,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 8,
    displayBol: "Dhā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" }],
  },

  // Vibhag 3: Khali (9 to 12)
  {
    matra: 9,
    displayBol: "Dhā",
    type: "khali",
    marker: "0",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 0.95, accent: "khali" }],
  },
  {
    matra: 10,
    displayBol: "Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Tin", dayanSample: "tin", velocity: 0.9, accent: "normal", dampenBayan: true }],
  },
  {
    matra: 11,
    displayBol: "Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Tin", dayanSample: "tin", velocity: 0.9, accent: "normal", dampenBayan: true }],
  },
  {
    matra: 12,
    displayBol: "Tā",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.95, accent: "normal", dampenBayan: true }],
  },

  // Vibhag 4: Taali 3 (13 to 16)
  {
    matra: 13,
    displayBol: "Tā",
    type: "taali",
    marker: "3",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Tā", combinedSample: "dha", velocity: 1.1, accent: "taali" }],
  },
  {
    matra: 14,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 15,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 16,
    displayBol: "Dhā",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.15, accent: "normal" }],
  },
];

// --------------------------------------------------------------------------
// 4. RUPAK (7 Matras · 3 + 2 + 2)
// Classical Theka: Tin Tin Na | Dhin Na | Dhin Na (Khali on 1)
// --------------------------------------------------------------------------
const rupakClassicalMatras: MatraDefinition[] = [
  // Vibhag 1: Khali on 1
  {
    matra: 1,
    displayBol: "Tin",
    type: "khali",
    marker: "0",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Tin", dayanSample: "tin", velocity: 1.05, accent: "khali", dampenBayan: true },
    ],
  },
  {
    matra: 2,
    displayBol: "Tin",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Tin", dayanSample: "tin", velocity: 0.95, accent: "normal" },
    ],
  },
  {
    matra: 3,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" },
    ],
  },
  // Vibhag 2: Taali 1 (Matra 4 & 5)
  {
    matra: 4,
    displayBol: "Dhīn",
    type: "taali",
    marker: "1",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.15, accent: "taali" },
    ],
  },
  {
    matra: 5,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" },
    ],
  },
  // Vibhag 3: Taali 2 (Matra 6 & 7)
  {
    matra: 6,
    displayBol: "Dhīn",
    type: "taali",
    marker: "2",
    vibhagIndex: 2,
    events: [
      { subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.15, accent: "taali" },
    ],
  },
  {
    matra: 7,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [
      { subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" },
    ],
  },
];

// --------------------------------------------------------------------------
// 5. JHAPTAAL (10 Matras · 2 + 3 + 2 + 3)
// Classical Theka: Dhi Na | Dhi Dhi Na | Ti Na | Dhi Dhi Na
// --------------------------------------------------------------------------
const jhaptaalClassicalMatras: MatraDefinition[] = [
  // Vibhag 1: Sam 1
  {
    matra: 1,
    displayBol: "Dhī",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.2, accent: "sam" }],
  },
  {
    matra: 2,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" }],
  },

  // Vibhag 2: Taali 2 (3 to 5)
  {
    matra: 3,
    displayBol: "Dhī",
    type: "taali",
    marker: "2",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.1, accent: "taali" }],
  },
  {
    matra: 4,
    displayBol: "Dhī",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 5,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" }],
  },

  // Vibhag 3: Khali (6 to 7)
  {
    matra: 6,
    displayBol: "Ti",
    type: "khali",
    marker: "0",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Ti", dayanSample: "ti", velocity: 0.95, accent: "khali", dampenBayan: true }],
  },
  {
    matra: 7,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" }],
  },

  // Vibhag 4: Taali 3 (8 to 10)
  {
    matra: 8,
    displayBol: "Dhī",
    type: "taali",
    marker: "3",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.1, accent: "taali" }],
  },
  {
    matra: 9,
    displayBol: "Dhī",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Dhī", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },
  {
    matra: 10,
    displayBol: "Nā",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "normal" }],
  },
];

// --------------------------------------------------------------------------
// 6. EKTAAL (12 Matras · 2 + 2 + 2 + 2 + 2 + 2)
// Classical Theka: Dhin Dhin | Dha Ge | Tirakita | Tu Na | Kat Ta | Dha Ge
// --------------------------------------------------------------------------
const ektaalClassicalMatras: MatraDefinition[] = [
  // Vibhag 1: Sam 1
  {
    matra: 1,
    displayBol: "Dhīn",
    type: "sam",
    marker: "X",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.2, accent: "sam" }],
  },
  {
    matra: 2,
    displayBol: "Dhīn",
    type: "matra",
    marker: "",
    vibhagIndex: 0,
    events: [{ subdivision: 0.0, bol: "Dhīn", combinedSample: "dhin", velocity: 1.0, accent: "normal" }],
  },

  // Vibhag 2: Khali (3 to 4)
  {
    matra: 3,
    displayBol: "Dhā",
    type: "khali",
    marker: "0",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "khali" }],
  },
  {
    matra: 4,
    displayBol: "Ge",
    type: "matra",
    marker: "",
    vibhagIndex: 1,
    events: [{ subdivision: 0.0, bol: "Ge", bayanSample: "ge", velocity: 0.9, accent: "normal" }],
  },

  // Vibhag 3: Taali 2 (5 to 6) with Tirakita 4-stroke subdivision!
  {
    matra: 5,
    displayBol: "Tirakita",
    type: "taali",
    marker: "2",
    vibhagIndex: 2,
    events: [
      { subdivision: 0.0, bol: "Ti", dayanSample: "ti", velocity: 0.9, accent: "normal" },
      { subdivision: 0.25, bol: "Ra", dayanSample: "te", velocity: 0.8, accent: "normal" },
      { subdivision: 0.5, bol: "Ki", bayanSample: "ke", velocity: 0.85, accent: "normal", dampenBayan: true },
      { subdivision: 0.75, bol: "Ta", dayanSample: "ta", velocity: 0.9, accent: "normal" },
    ],
  },
  {
    matra: 6,
    displayBol: "Tū",
    type: "matra",
    marker: "",
    vibhagIndex: 2,
    events: [{ subdivision: 0.0, bol: "Tū", dayanSample: "tun", velocity: 1.05, accent: "normal" }],
  },

  // Vibhag 4: Khali 2 (7 to 8)
  {
    matra: 7,
    displayBol: "Nā",
    type: "khali",
    marker: "0",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Nā", dayanSample: "na", velocity: 0.9, accent: "khali" }],
  },
  {
    matra: 8,
    displayBol: "Kat",
    type: "matra",
    marker: "",
    vibhagIndex: 3,
    events: [{ subdivision: 0.0, bol: "Kat", combinedSample: "kat", velocity: 1.0, accent: "normal", dampenBayan: true }],
  },

  // Vibhag 5: Taali 3 (9 to 10)
  {
    matra: 9,
    displayBol: "Tā",
    type: "taali",
    marker: "3",
    vibhagIndex: 4,
    events: [{ subdivision: 0.0, bol: "Tā", dayanSample: "ta", velocity: 0.95, accent: "normal", dampenBayan: true }],
  },
  {
    matra: 10,
    displayBol: "Dhā",
    type: "matra",
    marker: "",
    vibhagIndex: 4,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.05, accent: "normal" }],
  },

  // Vibhag 6: Taali 4 (11 to 12)
  {
    matra: 11,
    displayBol: "Ge",
    type: "taali",
    marker: "4",
    vibhagIndex: 5,
    events: [{ subdivision: 0.0, bol: "Ge", bayanSample: "ge", velocity: 0.95, accent: "normal" }],
  },
  {
    matra: 12,
    displayBol: "Dhā",
    type: "matra",
    marker: "",
    vibhagIndex: 5,
    events: [{ subdivision: 0.0, bol: "Dhā", combinedSample: "dha", velocity: 1.15, accent: "normal" }],
  },
];

// Helper to generate backward-compatible flat bols array
function extractFlatBols(matras: MatraDefinition[]) {
  return matras.map((m) => {
    const firstEv = m.events[0];
    const key = firstEv?.combinedSample || firstEv?.dayanSample || firstEv?.bayanSample || firstEv?.sampleKey || "dha";
    return {
      matra: m.matra,
      bol: m.displayBol,
      sampleKey: key,
      type: m.type,
      marker: m.marker,
      vibhagIndex: m.vibhagIndex,
      isVibhagStart: firstEv?.accent === "sam" || firstEv?.accent === "taali" || firstEv?.accent === "khali",
      accentWeight: firstEv?.velocity ?? 1.0,
    };
  });
}

// --------------------------------------------------------------------------
// MASTER TAAL CATALOG
// --------------------------------------------------------------------------
export const TAAL_CATALOG: Record<string, TaalPattern> = {
  keherwa: {
    id: "keherwa",
    name: "Keherwa",
    devanagari: "कहरवा",
    totalMatras: 8,
    vibhags: [4, 4],
    vibhagStructure: "4 + 4",
    description: "Traditional devotional rhythm for kirtans, bhajans, and folk singing.",
    tempoRange: { min: 40, max: 180, default: 80 },
    variations: [
      {
        id: "basic",
        name: "Classical Theka",
        tag: "Standard Theka",
        description: "Authentic classical theka: Dhā · Ge · Nā · Ti | Nā · Ka · Dhī · Nā.",
        matras: keherwaClassicalMatras,
      },
      {
        id: "bhajani",
        name: "Bhajani / Kirtan",
        tag: "Devotional Swing",
        description: "Swinging temple rhythm for sacred singing: Dhā-Tin · - Tā · Tā-Tin · Dhā-Ge.",
        matras: keherwaBhajaniMatras,
      },
      {
        id: "prakar",
        name: "Laya Prakar",
        tag: "Continuous Groove",
        description: "Rolling half-matra continuous flow: Dhā-Ge · Nā-Ti · Nā-Ka · Dhī-Nā.",
        matras: keherwaPrakarMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },

  dadra: {
    id: "dadra",
    name: "Dadra",
    devanagari: "दादरा",
    totalMatras: 6,
    vibhags: [3, 3],
    vibhagStructure: "3 + 3",
    description: "Lively six-beat cycle for devotional bhajans, folk songs, and light classical pieces.",
    tempoRange: { min: 50, max: 180, default: 90 },
    variations: [
      {
        id: "basic",
        name: "Classical Theka",
        tag: "Standard Theka",
        description: "Authentic classical Dadra: Dhā · Dhīn · Nā | Dhā · Tin · Nā.",
        matras: dadraClassicalMatras,
      },
      {
        id: "bhajani",
        name: "Bhajani Dadra",
        tag: "6/8 Devotional Swing",
        description: "Swinging 6-beat devotional pattern: Dhā-Ti · Dhā-Ge · Nā | Tā-Ti · Tā-Ka · Nā.",
        matras: dadraBhajaniMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },

  teentaal: {
    id: "teentaal",
    name: "Teentaal",
    devanagari: "तीनताल",
    totalMatras: 16,
    vibhags: [4, 4, 4, 4],
    vibhagStructure: "4 + 4 + 4 + 4",
    description: "The foundational 16-beat cycle of Indian classical music with 3 claps and 1 wave.",
    tempoRange: { min: 40, max: 160, default: 72 },
    variations: [
      {
        id: "basic",
        name: "Classical Theka",
        tag: "16-Beat Foundation",
        description: "Dhā · Dhīn · Dhīn · Dhā | Dhā · Dhīn · Dhīn · Dhā | Dhā · Tin · Tin · Tā | Tā · Dhīn · Dhīn · Dhā.",
        matras: teentaalClassicalMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },

  rupak: {
    id: "rupak",
    name: "Rupak",
    devanagari: "रूपक",
    totalMatras: 7,
    vibhags: [3, 2, 2],
    vibhagStructure: "3 + 2 + 2",
    description: "Asymmetrical 7-beat cycle that uniquely begins on an open Khali.",
    tempoRange: { min: 45, max: 160, default: 76 },
    variations: [
      {
        id: "basic",
        name: "Classical Theka",
        tag: "Khali on 1",
        description: "Tin · Tin · Nā | Dhīn · Nā | Dhīn · Nā.",
        matras: rupakClassicalMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },

  jhaptaal: {
    id: "jhaptaal",
    name: "Jhaptaal",
    devanagari: "झपताल",
    totalMatras: 10,
    vibhags: [2, 3, 2, 3],
    vibhagStructure: "2 + 3 + 2 + 3",
    description: "Stately 10-beat rhythm popular in devotional stotras, sadra, and classical khayal.",
    tempoRange: { min: 45, max: 150, default: 70 },
    variations: [
      {
        id: "basic",
        name: "Classical Theka",
        tag: "10-Beat Theka",
        description: "Dhī · Nā | Dhī · Dhī · Nā | Ti · Nā | Dhī · Dhī · Nā.",
        matras: jhaptaalClassicalMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },

  ektaal: {
    id: "ektaal",
    name: "Ektaal",
    devanagari: "एकताल",
    totalMatras: 12,
    vibhags: [2, 2, 2, 2, 2, 2],
    vibhagStructure: "2 + 2 + 2 + 2 + 2 + 2",
    description: "12-beat classical cycle renowned for rolling Tirakita cadences.",
    tempoRange: { min: 40, max: 160, default: 66 },
    variations: [
      {
        id: "basic",
        name: "Classical with Tirakita",
        tag: "12-Beat with Tirakita",
        description: "Dhīn · Dhīn | Dhā · Ge | Tirakita · Tū | Nā · Kat | Tā · Dhā | Ge · Dhā.",
        matras: ektaalClassicalMatras,
      },
    ],
    get bols() {
      return extractFlatBols(this.variations[0].matras);
    },
  },
};

export const TAAL_ITEMS = Object.values(TAAL_CATALOG);
