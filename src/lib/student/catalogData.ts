export type CourseRecord = {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  thumbnail_url: string;
  price_eur: number;
  total_modules: number;
  total_lessons: number;
};

export type CourseModuleRecord = {
  id: string;
  course_id: string;
  module_number: string;
  title: string;
  subtitle: string;
  purpose: string;
  key_principles: string[];
  sort_order: number;
};

export type LessonRecord = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_number: string;
  title: string;
  description: string;
  lesson_type: "video" | "theory" | "practice" | "kirtan";
  content_markdown: string;
  practice_instructions: string;
  duration_seconds: number;
  bunny_library_id: string | null;
  bunny_video_id: string | null;
  preview_video_url: string | null;
  is_preview: boolean;
  screenshot_policy: "disabled" | "one_per_lesson" | "unlimited";
  sort_order: number;
};

export type ResourceRecord = {
  id: string;
  scope: "module" | "lesson";
  course_id: string;
  module_id?: string;
  lesson_id?: string | null;
  title: string;
  resource_kind: string;
  resource_type?: string;
  description?: string | null;
  file_name: string;
  original_file_name?: string;
  mime_type?: string;
  storage_bucket: string;
  storage_path: string;
  file_size_bytes: number;
  display_order?: number;
  created_at?: string;
};

export type CourseVideoAssetRecord = {
  id: string;
  course_id: string;
  module_id: string;
  lesson_id: string;
  bunny_library_id: string;
  bunny_video_id: string;
  video_title: string;
  description: string | null;
  video_duration_seconds: number | null;
  thumbnail_url: string | null;
  display_order: number;
};

export type QuizQuestionRecord = {
  id: string;
  quiz_id: string;
  question_type: "multiple_choice" | "multiple_select" | "true_false";
  prompt: string;
  options: string[];
  correct_options: number[];
  explanation: string;
  sort_order: number;
};

export type QuizRecord = {
  id: string;
  course_id: string;
  module_id: string | null;
  lesson_id: string | null;
  scope: "lesson" | "module" | "studio";
  title: string;
  description: string;
  passing_score: number;
  allow_retake: boolean;
  is_required: boolean;
  questions: QuizQuestionRecord[];
};

export type KirtanSegment = {
  chord?: string;
  text: string;
};

export type KirtanLyricLine = {
  line_order: number;
  stanza_label: string;
  segments: KirtanSegment[];
  phonetic_line: string;
  translation_line: string;
};

export type KirtanRecord = {
  id: string;
  slug: string;
  title: string;
  level: string;
  deity_category: string;
  original_key: string;
  learning_key: string;
  scale_type: "Major" | "Minor";
  tempo: string;
  description: string;
  meaning: string;
  cover_image: string;
  audio_url: string | null;
  bunny_video_id: string | null;
  pdf_storage_path: string | null;
  pdf_file_name: string | null;
  is_public_preview: boolean;
  sort_order: number;
  lyrics: KirtanLyricLine[];
};

export const COURSE_108_RECORD: CourseRecord = {
  id: "recorded-bhakti-foundation",
  slug: "108-harmonium-course",
  title: "108 Harmonium Course",
  subtitle: "A journey into harmonium, singing and devotional music.",
  description:
    "Understand the basics of music, recognise notes, play simple scales and chords, sing along with your harmonium and play your first kirtans.",
  thumbnail_url: "/course_images/justprem-kirtan.png",
  price_eur: 108,
  total_modules: 5,
  total_lessons: 29,
};

export const FALLBACK_MODULES: CourseModuleRecord[] = [
  {
    id: "module-1",
    course_id: "recorded-bhakti-foundation",
    module_number: "01",
    title: "THE AWAKENING OF SOUND",
    subtitle: "Discover music as a path of devotion.",
    purpose:
      "A gentle introduction to the people, ideas and devotional practices at the heart of Just Prem – Sound of Devotion.",
    key_principles: [
      "Meet the course teachers and team.",
      "Understand the foundations of Bhakti Yoga.",
      "Discover the inspiration behind the course.",
      "Explore Nada Yoga, sound, chanting and mantra.",
    ],
    sort_order: 1,
  },
  {
    id: "module-2",
    course_id: "recorded-bhakti-foundation",
    module_number: "02",
    title: "MEET YOUR HARMONIUM",
    subtitle: "Become comfortable with your instrument.",
    purpose:
      "Get to know the harmonium step by step, find a comfortable way to play and begin recognising notes.",
    key_principles: [
      "Learn the parts of your harmonium.",
      "Use the bellows and place your fingers.",
      "Practise comfortable sitting posture and hand position.",
      "Find Sa Re Ga Ma Pa Dha Ni Sa on the keys.",
    ],
    sort_order: 2,
  },
  {
    id: "module-3",
    course_id: "recorded-bhakti-foundation",
    module_number: "03",
    title: "FIND YOUR VOICE",
    subtitle: "Explore singing with patience and confidence.",
    purpose:
      "Begin with simple listening and vocal exercises, then connect your voice with the notes on your harmonium.",
    key_principles: [
      "Learn the basic Sargam sequence.",
      "Build confidence through practice.",
      "Try gentle pitch and listening exercises.",
      "Sing along with your harmonium.",
    ],
    sort_order: 3,
  },
  {
    id: "module-4",
    course_id: "recorded-bhakti-foundation",
    module_number: "04",
    title: "UNDERSTANDING THE LANGUAGE OF MUSIC",
    subtitle: "Learn the basics you need to start playing.",
    purpose:
      "Make scales and chords approachable, with foundational examples and a simple way to understand which chords work together.",
    key_principles: [
      "Understand the difference between major and minor.",
      "Learn A, B, C and D major and minor scales.",
      "Learn A, B, C and D major and minor chords.",
      "Discover simple chord families.",
    ],
    sort_order: 4,
  },
  {
    id: "module-5",
    course_id: "recorded-bhakti-foundation",
    module_number: "05",
    title: "YOUR FIRST KIRTAN",
    subtitle: "Bring the foundations together through devotional music.",
    purpose:
      "Explore how chords support a song, learn beginner-friendly kirtans and bring voice and harmonium together in practice.",
    key_principles: [
      "Understand simple chord progressions.",
      "Practise singing and playing together.",
      "Learn your first devotional songs.",
      "Continue with guided musical meditation and free singing.",
    ],
    sort_order: 5,
  },
];

export const FALLBACK_LESSONS: LessonRecord[] = [
  {
    id: "1.1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-1",
    lesson_number: "1.1",
    title: "Welcome to Just Prem",
    description: "Meet your teachers and team, and learn how to find your way through the course.",
    lesson_type: "video",
    content_markdown:
      "Welcome to Just Prem – Sound of Devotion. In this opening session, meet your guides and understand how to move steadily through the five modules without rushing.",
    practice_instructions:
      "Watch with a calm mind. Notice how the course is paced for reflection and daily 15-minute practice.",
    duration_seconds: 480,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: true,
    screenshot_policy: "disabled",
    sort_order: 1,
  },
  {
    id: "1.2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-1",
    lesson_number: "1.2",
    title: "My Journey with Music & Bhakti",
    description: "The personal inspiration behind this course and the path of devotional music.",
    lesson_type: "video",
    content_markdown:
      "Explore the story behind Just Prem and how harmonium, chanting and kirtan grew from personal devotion into a shared musical sanctuary.",
    practice_instructions:
      "Reflect on what drew you to the harmonium and set a quiet intention for your 108 Harmonium Course journey.",
    duration_seconds: 620,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 2,
  },
  {
    id: "1.3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-1",
    lesson_number: "1.3",
    title: "Introduction to Bhakti Yoga",
    description: "An introduction to devotion and music as a way to connect with the heart.",
    lesson_type: "theory",
    content_markdown:
      "Bhakti Yoga is the yoga of love and devotion. Sound and chanting are not performances — they become a bridge between breath, heart and awareness.",
    practice_instructions:
      "Before opening your harmonium today, take three slow breaths and listen to silence for 60 seconds.",
    duration_seconds: 540,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 3,
  },
  {
    id: "1.4",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-1",
    lesson_number: "1.4",
    title: "Introduction to Nada Yoga",
    description: "Discover the role of sound, chanting and mantras in devotional practice.",
    lesson_type: "theory",
    content_markdown:
      "Nada Yoga teaches that all creation hums with subtle vibration. Chanting mantras aligns your voice, nervous system and attention with stillness.",
    practice_instructions:
      "Chant a gentle sustained Om for 5 minutes alongside a tanpura drone in C or C# inside Practice Studio.",
    duration_seconds: 580,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 4,
  },
  {
    id: "2.1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.1",
    title: "Getting to Know Your Harmonium",
    description: "A friendly introduction to the harmonium's parts, keys, bellows and reeds.",
    lesson_type: "video",
    content_markdown:
      "Understand the air chamber, main and drone stops, coupler, reed banks, and wooden keys so you care for your instrument with ease.",
    practice_instructions:
      "Inspect your harmonium stops gently and ensure the bellows lock is open before pumping.",
    duration_seconds: 690,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 5,
  },
  {
    id: "2.2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.2",
    title: "How to Play",
    description: "Explore sitting posture, hand and finger placement, and a steady bellows technique.",
    lesson_type: "practice",
    content_markdown:
      "Discover relaxed shoulder and sit-bone posture, gentle curved fingers on the keys, and smooth left-hand bellows pumping without jerky air breaks.",
    practice_instructions:
      "Practise steady silent bellows pumping for 3 minutes, then hold a single C note continuously across 4 bellows cycles.",
    duration_seconds: 740,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 6,
  },
  {
    id: "2.3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.3",
    title: "Discovering the Musical Notes",
    description: "Find Sa Re Ga Ma Pa Dha Ni Sa on your harmonium and begin to recognise notes by listening and playing.",
    lesson_type: "practice",
    content_markdown:
      "Learn how the black-key groups of 2 and 3 give you instant orientation across the keyboard and locate Sa Re Ga Ma Pa Dha Ni Sa clearly.",
    practice_instructions:
      "Play Sa–Re–Ga–Ma–Pa–Dha–Ni–Sa slowly ascending and descending using thumb-under pivots.",
    duration_seconds: 810,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 7,
  },
  {
    id: "2.4",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.4",
    title: "Chapter 4",
    description: "Module 02 chapter video.",
    lesson_type: "video",
    content_markdown: "",
    practice_instructions: "",
    duration_seconds: 0,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 8,
  },
  {
    id: "2.5",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.5",
    title: "Chapter 5",
    description: "Module 02 chapter video.",
    lesson_type: "video",
    content_markdown: "",
    practice_instructions: "",
    duration_seconds: 0,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 9,
  },
  {
    id: "2.6",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.6",
    title: "Chapter 6",
    description: "Module 02 chapter video.",
    lesson_type: "video",
    content_markdown: "",
    practice_instructions: "",
    duration_seconds: 0,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 10,
  },
  {
    id: "2.7",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_number: "2.7",
    title: "Chapter 7",
    description: "Module 02 chapter video.",
    lesson_type: "video",
    content_markdown: "",
    practice_instructions: "",
    duration_seconds: 0,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 11,
  },
  {
    id: "3.1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-3",
    lesson_number: "3.1",
    title: "Introduction to Sargam",
    description: "Learn Sa Re Ga Ma Pa Dha Ni Sa as a simple way to explore musical notes with your voice.",
    lesson_type: "theory",
    content_markdown:
      "Sargam connects what your ear hears with what your voice sings and what your hand touches. Learn the seven pure (Shuddha) swaras and movable Sa.",
    practice_instructions:
      "Sing each swara name clearly while holding the key softly so ear and voice lock onto the pitch.",
    duration_seconds: 600,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 12,
  },
  {
    id: "3.2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-3",
    lesson_number: "3.2",
    title: "Your First Vocal Practice",
    description: "Gentle exercises to develop pitch, listening and confidence, at a pace that feels comfortable.",
    lesson_type: "practice",
    content_markdown:
      "Humming (Bhramari), breath release, and gentle two-note and three-note Sargam motifs help free your natural speaking voice for devotion.",
    practice_instructions:
      "Spend 5 minutes humming Sa and Pa with relaxed jaw, then practise Sa–Re–Ga–Re–Sa at 70 BPM.",
    duration_seconds: 780,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 13,
  },
  {
    id: "3.3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-3",
    lesson_number: "3.3",
    title: "Singing with Your Harmonium",
    description: "Connect your voice with the notes you play and begin singing along with your instrument.",
    lesson_type: "practice",
    content_markdown:
      "Coordinate bellows pressure, finger movement and gentle singing without forcing volume. Listen first, play gently, then join your voice.",
    practice_instructions:
      "Choose a comfortable Sa key in Practice Studio and echo 3-note melodies with the tanpura drone.",
    duration_seconds: 840,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 14,
  },
  {
    id: "4.1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-4",
    lesson_number: "4.1",
    title: "Introduction to Scales",
    description: "Understand what a scale is and explore the difference between major and minor sounds.",
    lesson_type: "theory",
    content_markdown:
      "Learn the Tone–Tone–Semitone scale pattern, why Major feels open and sunlit, and why Natural Minor feels contemplative and devotional.",
    practice_instructions:
      "Listen to C Major vs C Minor side by side in Studio Scales & Ragas and describe the emotional shift.",
    duration_seconds: 660,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 15,
  },
  {
    id: "4.2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-4",
    lesson_number: "4.2",
    title: "Your First Four Scales",
    description: "Practise A, B, C and D major and minor scales on your harmonium.",
    lesson_type: "practice",
    content_markdown:
      "Build A, B, C and D major and natural minor scales step by step with finger numbering so every song key feels familiar.",
    practice_instructions:
      "Practise C Major, D Major, A Minor and B Minor ascending and descending cleanly at 80 BPM.",
    duration_seconds: 920,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 16,
  },
  {
    id: "4.3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-4",
    lesson_number: "4.3",
    title: "Your First Four Chords",
    description: "Learn A, B, C and D major and minor chords as foundations for accompanying songs.",
    lesson_type: "practice",
    content_markdown:
      "Form triads (Root, 3rd, 5th) across A, B, C and D major and minor with clean hand shapes and minimal finger travel.",
    practice_instructions:
      "Hold each triad for 4 beats in your left bellows rhythm, alternating between Major and Minor.",
    duration_seconds: 880,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 17,
  },
  {
    id: "4.4",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-4",
    lesson_number: "4.4",
    title: "Understanding Chord Families",
    description: "Learn simple formulas that help you discover which chords belong together.",
    lesson_type: "theory",
    content_markdown:
      "Discover why I, IV, V and vi belong naturally together in Major keys, and how i, VI, III and VII frame devotional minor chants.",
    practice_instructions:
      "Open Practice Studio -> Family Chords and trace the chords inside C Major and A Minor.",
    duration_seconds: 720,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 18,
  },
  {
    id: "5.1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.1",
    title: "Namah Sri Vitthala",
    description: "Kirtan chapter 1 in Module 05: learn to play and sing Namah Sri Vitthala.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Namah Sri Vitthala.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 72,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 19,
  },
  {
    id: "5.2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.2",
    title: "Mahadev Shambho",
    description: "Kirtan chapter 2 in Module 05: learn to play and sing Mahadev Shambho.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Mahadev Shambho.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 72,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 20,
  },
  {
    id: "5.3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.3",
    title: "Radhe Radhe Govinda",
    description: "Kirtan chapter 3 in Module 05: learn to play and sing Radhe Radhe Govinda.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Radhe Radhe Govinda.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 67,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 21,
  },
  {
    id: "5.4",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.4",
    title: "Jai Maa, Jai Maa, Jai Maa",
    description: "Kirtan chapter 4 in Module 05: learn to play and sing Jai Maa, Jai Maa, Jai Maa.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Jai Maa, Jai Maa, Jai Maa.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 72,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 22,
  },
  {
    id: "5.5",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.5",
    title: "Narayani Narayani",
    description: "Kirtan chapter 5 in Module 05: learn to play and sing Narayani Narayani.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Narayani Narayani.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 115,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 23,
  },
  {
    id: "5.6",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.6",
    title: "Guru Dev Guru Dev Namo",
    description: "Kirtan chapter 6 in Module 05: learn to play and sing Guru Dev Guru Dev Namo.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Guru Dev Guru Dev Namo.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 70,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 24,
  },
  {
    id: "5.7",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.7",
    title: "Om Mata Kali",
    description: "Kirtan chapter 7 in Module 05: learn to play and sing Om Mata Kali.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Om Mata Kali.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 72,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 25,
  },
  {
    id: "5.8",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.8",
    title: "Ganapati Bappa Morya",
    description: "Kirtan chapter 8 in Module 05: learn to play and sing Ganapati Bappa Morya.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Ganapati Bappa Morya.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 94,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 26,
  },
  {
    id: "5.9",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.9",
    title: "Sitaram, Sitaram",
    description: "Kirtan chapter 9 in Module 05: learn to play and sing Sitaram, Sitaram.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Sitaram, Sitaram.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 74,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 27,
  },
  {
    id: "5.10",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.10",
    title: "Aadi Parashakti Maa",
    description: "Kirtan chapter 10 in Module 05: learn to play and sing Aadi Parashakti Maa.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Aadi Parashakti Maa.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 74,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 28,
  },
  {
    id: "5.11",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_number: "5.11",
    title: "Hare Krishna",
    description: "Kirtan chapter 11 in Module 05: learn to play and sing Hare Krishna.",
    lesson_type: "kirtan",
    content_markdown: "Follow the harmonium chord flow and vocal melody for Hare Krishna.",
    practice_instructions: "Practice slowly at first with steady bellows, then sing along.",
    duration_seconds: 127,
    bunny_library_id: null,
    bunny_video_id: null,
    preview_video_url: null,
    is_preview: false,
    screenshot_policy: "disabled",
    sort_order: 29,
  },
];

export const FALLBACK_MODULE_RESOURCES: ResourceRecord[] = [
  { id: "mr-1", scope: "module", course_id: "recorded-bhakti-foundation", module_id: "module-1", title: "Module 01 Study Guide: Bhakti & Nada Yoga", resource_kind: "study_guide", file_name: "module-01-study-guide.pdf", storage_bucket: "course-resources", storage_path: "modules/module-1/module-01-study-guide.pdf", file_size_bytes: 428000 },
  { id: "mr-2", scope: "module", course_id: "recorded-bhakti-foundation", module_id: "module-2", title: "Module 02 Workbook: Harmonium Anatomy & Swara Map", resource_kind: "workbook", file_name: "module-02-workbook.pdf", storage_bucket: "course-resources", storage_path: "modules/module-2/module-02-workbook.pdf", file_size_bytes: 612000 },
  { id: "mr-3", scope: "module", course_id: "recorded-bhakti-foundation", module_id: "module-3", title: "Module 03 Vocal & Sargam Practice Booklet", resource_kind: "workbook", file_name: "module-03-vocal-booklet.pdf", storage_bucket: "course-resources", storage_path: "modules/module-3/module-03-vocal-booklet.pdf", file_size_bytes: 514000 },
  { id: "mr-4", scope: "module", course_id: "recorded-bhakti-foundation", module_id: "module-4", title: "Module 04 Master Reference: A–D Scales & Chord Families", resource_kind: "study_guide", file_name: "module-04-scales-chords.pdf", storage_bucket: "course-resources", storage_path: "modules/module-4/module-04-scales-chords.pdf", file_size_bytes: 784000 },
  { id: "mr-5", scope: "module", course_id: "recorded-bhakti-foundation", module_id: "module-5", title: "Module 05 Kirtan Songbook & Chord Charts", resource_kind: "workbook", file_name: "module-05-kirtan-songbook.pdf", storage_bucket: "course-resources", storage_path: "modules/module-5/module-05-kirtan-songbook.pdf", file_size_bytes: 946000 },
];

export const FALLBACK_LESSON_RESOURCES: ResourceRecord[] = [
  { id: "lr-13", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "1.3", title: "Lesson 1.3 Notes: Principles of Bhakti Yoga", resource_kind: "notes", file_name: "lesson-1-3-bhakti-notes.pdf", storage_bucket: "course-resources", storage_path: "lessons/1.3/lesson-1-3-bhakti-notes.pdf", file_size_bytes: 245000 },
  { id: "lr-22", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "2.2", title: "Lesson 2.2 Exercise: Bellows & Finger Posture Sheet", resource_kind: "exercise", file_name: "lesson-2-2-bellows-posture.pdf", storage_bucket: "course-resources", storage_path: "lessons/2.2/lesson-2-2-bellows-posture.pdf", file_size_bytes: 312000 },
  { id: "lr-23", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "2.3", title: "Lesson 2.3 Keyboard Chart: Sa Re Ga Ma Pa Dha Ni Sa", resource_kind: "practice_sheet", file_name: "lesson-2-3-sargam-keys.pdf", storage_bucket: "course-resources", storage_path: "lessons/2.3/lesson-2-3-sargam-keys.pdf", file_size_bytes: 298000 },
  { id: "lr-42", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "4.2", title: "Lesson 4.2 Practice Sheet: A, B, C & D Scales", resource_kind: "practice_sheet", file_name: "lesson-4-2-four-scales.pdf", storage_bucket: "course-resources", storage_path: "lessons/4.2/lesson-4-2-four-scales.pdf", file_size_bytes: 364000 },
  { id: "lr-43", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "4.3", title: "Lesson 4.3 Chord Diagrams: A, B, C & D Major & Minor", resource_kind: "practice_sheet", file_name: "lesson-4-3-four-chords.pdf", storage_bucket: "course-resources", storage_path: "lessons/4.3/lesson-4-3-four-chords.pdf", file_size_bytes: 351000 },
  { id: "lr-52", scope: "lesson", course_id: "recorded-bhakti-foundation", lesson_id: "5.2", title: "Lesson 5.2 Complete Lyric & Chord Lead Sheets", resource_kind: "practice_sheet", file_name: "lesson-5-2-kirtan-sheets.pdf", storage_bucket: "course-resources", storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf", file_size_bytes: 520000 },
];

export const FALLBACK_QUIZZES: QuizRecord[] = [
  {
    id: "quiz-module-1",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-1",
    lesson_id: "1.4",
    scope: "module",
    title: "Module 01 Reflection Check: Bhakti & Nada Yoga",
    description: "Review the spiritual and sonic foundations introduced in Module 01.",
    passing_score: 70,
    allow_retake: true,
    is_required: false,
    questions: [
      { id: "10000000-0000-4000-8000-000000000101", quiz_id: "quiz-module-1", question_type: "multiple_choice", prompt: 'In Nada Yoga, what does "Nada" primarily refer to?', options: ["Sacred sound and subtle vibration", "Only fast percussion rhythms", "Mechanical reed tuning", "Silent breathing alone"], correct_options: [0], explanation: "Nada Yoga is the contemplative path of sacred sound and inner vibration.", sort_order: 1 },
      { id: "10000000-0000-4000-8000-000000000102", quiz_id: "quiz-module-1", question_type: "true_false", prompt: "Bhakti Yoga treats devotional music primarily as a stage performance rather than a connection with the heart.", options: ["True", "False"], correct_options: [1], explanation: "False — in Bhakti Yoga, chanting and harmonium serve devotion and sincere heart connection.", sort_order: 2 },
    ],
  },
  {
    id: "quiz-module-2",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-2",
    lesson_id: "2.3",
    scope: "module",
    title: "Module 02 Check: Harmonium Parts & Notes",
    description: "Confirm you can identify harmonium parts and locate Sa–Ni comfortably.",
    passing_score: 70,
    allow_retake: true,
    is_required: false,
    questions: [
      { id: "10000000-0000-4000-8000-000000000201", quiz_id: "quiz-module-2", question_type: "multiple_choice", prompt: "Which hand traditionally operates the harmonium bellows while the right hand plays melodies/chords?", options: ["Left hand pumps bellows, right hand plays keys", "Both hands pump bellows together", "Right hand pumps bellows only", "Feet operate bellows"], correct_options: [0], explanation: "Right-handed harmonium playing typically places the left hand smoothly on the bellows and right hand on the keys.", sort_order: 1 },
      { id: "10000000-0000-4000-8000-000000000202", quiz_id: "quiz-module-2", question_type: "multiple_select", prompt: "Select all good practices for beginner harmonium posture:", options: ["Keep shoulders relaxed rather than raised", "Support gentle curved fingers on the keys", "Hold breath while squeezing bellows", "Open the bellows lock before pumping"], correct_options: [0, 1, 3], explanation: "Relaxed shoulders, curved fingers, and unlocking the bellows keep sound flowing smoothly.", sort_order: 2 },
    ],
  },
  {
    id: "quiz-module-3",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-3",
    lesson_id: "3.3",
    scope: "module",
    title: "Module 03 Check: Sargam & Vocal Connection",
    description: "Check your understanding of Sargam order and relaxed singing posture.",
    passing_score: 70,
    allow_retake: true,
    is_required: false,
    questions: [
      { id: "10000000-0000-4000-8000-000000000301", quiz_id: "quiz-module-3", question_type: "multiple_choice", prompt: "What is the natural sequence of the seven Shuddha Swaras?", options: ["Sa Re Ga Ma Pa Dha Ni", "Sa Ga Re Ma Dha Pa Ni", "Sa Ma Ga Re Pa Ni Dha", "Pa Dha Ni Sa Re Ga Ma"], correct_options: [0], explanation: "The seven pure swaras ascend in order: Sa Re Ga Ma Pa Dha Ni (returning to upper Sa).", sort_order: 1 },
      { id: "10000000-0000-4000-8000-000000000302", quiz_id: "quiz-module-3", question_type: "true_false", prompt: "In Indian music, Sa is fixed to only the white C key for every singer.", options: ["True", "False"], correct_options: [1], explanation: "False — Sa is movable so every student can pick a comfortable vocal pitch.", sort_order: 2 },
    ],
  },
  {
    id: "quiz-module-4",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-4",
    lesson_id: "4.4",
    scope: "module",
    title: "Module 04 Assessment: Scales, Chords & Families",
    description: "Verify your grasp of major/minor sounds and chord family formulas.",
    passing_score: 70,
    allow_retake: true,
    is_required: true,
    questions: [
      { id: "10000000-0000-4000-8000-000000000401", quiz_id: "quiz-module-4", question_type: "multiple_choice", prompt: "What differentiates a Major triad (Root – Major 3rd – 5th) from a Minor triad?", options: ["The 3rd note is lowered by one semitone in a Minor triad", "The 5th note is doubled", "Major chords use only black keys", "Minor chords have four notes"], correct_options: [0], explanation: "Lowering the 3rd by one semitone shifts the triad from bright Major to reflective Minor.", sort_order: 1 },
      { id: "10000000-0000-4000-8000-000000000402", quiz_id: "quiz-module-4", question_type: "multiple_select", prompt: "In C Major, which chords belong to the primary I – IV – V chord family?", options: ["C Major", "F Major", "G Major", "F# Major"], correct_options: [0, 1, 2], explanation: "In C Major: I = C, IV = F, and V = G.", sort_order: 2 },
    ],
  },
  {
    id: "quiz-module-5",
    course_id: "recorded-bhakti-foundation",
    module_id: "module-5",
    lesson_id: "5.1",
    scope: "module",
    title: "Module 05 Final Knowledge Check: Progressions & Kirtan",
    description: "Bring together chord progressions and devotional accompaniment.",
    passing_score: 70,
    allow_retake: true,
    is_required: false,
    questions: [
      { id: "10000000-0000-4000-8000-000000000501", quiz_id: "quiz-module-5", question_type: "multiple_choice", prompt: "Which Roman numeral chord progression is classic for uplifting devotional kirtans in C Major (C – G – Am – F)?", options: ["I – V – vi – IV", "i – ii° – vii° – V", "IV – II – VI – III", "V – I – ii – vii°"], correct_options: [0], explanation: "C (I) – G (V) – Am (vi) – F (IV) is the timeless I–V–vi–IV devotional progression.", sort_order: 1 },
    ],
  },
];

export const FALLBACK_KIRTAN_LIST: KirtanRecord[] = [
  {
    id: "om-gan-ganapataye",
    slug: "om-gan-ganapataye",
    title: "Om Gan Ganapataye",
    level: "Beginner",
    deity_category: "Ganesha",
    original_key: "C Major",
    learning_key: "C Major",
    scale_type: "Major",
    tempo: "72 BPM",
    description: "Invocation to Lord Ganesha removing inner obstacles before beginning music and devotion.",
    meaning: "Salutations to the remover of obstacles and guardian of auspicious beginnings.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "om-gan-ganapataye-sheet.pdf",
    is_public_preview: true,
    sort_order: 1,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "C", text: "Om Gan Ganapataye " }, { chord: "F", text: "Namo Namah" }, { chord: "G", text: " · Sri Siddhi Vinayaka " }, { chord: "C", text: "Namo Namah" }], phonetic_line: "Om Gam Ga-na-pa-ta-ye Na-mo Na-mah", translation_line: "Salutations to Ganesha, bestower of auspiciousness." },
      { line_order: 2, stanza_label: "Refrain", segments: [{ chord: "Am", text: "Ashta Vinayaka " }, { chord: "F", text: "Namo Namah · " }, { chord: "G", text: "Ganapati Bappa " }, { chord: "C", text: "Morya" }], phonetic_line: "Ash-ta Vi-na-ya-ka Na-mo Na-mah", translation_line: "We bow to the eight sacred forms of Ganesha." },
    ],
  },
  {
    id: "sita-ram",
    slug: "sita-ram",
    title: "Sita Ram Hanuman",
    level: "Beginner",
    deity_category: "Rama & Sita",
    original_key: "C Major",
    learning_key: "C Major",
    scale_type: "Major",
    tempo: "74 BPM",
    description: "Steady devotional chant balancing heart devotion and courageous service.",
    meaning: "Honoring the union of sacred grace (Sita) and steadfast dharma (Rama).",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "sita-ram-hanuman-sheet.pdf",
    is_public_preview: false,
    sort_order: 2,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "C", text: "Sita Ram Sita Ram " }, { chord: "F", text: "Sita Ram Bolo · " }, { chord: "G", text: "Radhe Shyam Radhe Shyam " }, { chord: "C", text: "Radhe Shyam Bolo" }], phonetic_line: "Si-ta Ram Si-ta Ram Bo-lo", translation_line: "Sing the sacred names of Sita-Ram and Radhe-Shyam." },
    ],
  },
  {
    id: "hare-krishna-foundation",
    slug: "hare-krishna-mahamantra",
    title: "Hare Krishna Mahamantra",
    level: "Beginner",
    deity_category: "Krishna",
    original_key: "D Major",
    learning_key: "C Major",
    scale_type: "Major",
    tempo: "76 BPM",
    description: "Classic four-chord call-and-response kirtan moving smoothly between I, V, vi and IV.",
    meaning: "Prayer to the supreme source of divine joy and loving service.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "hare-krishna-sheet.pdf",
    is_public_preview: false,
    sort_order: 3,
    lyrics: [
      { line_order: 1, stanza_label: "Mantra Line 1", segments: [{ chord: "C", text: "Hare Krishna Hare Krishna · " }, { chord: "G", text: "Krishna Krishna Hare Hare" }], phonetic_line: "Ha-re Krish-na Ha-re Krish-na", translation_line: "O divine energy and source of bliss, draw me closer." },
      { line_order: 2, stanza_label: "Mantra Line 2", segments: [{ chord: "Am", text: "Hare Rama Hare Rama · " }, { chord: "F", text: "Rama Rama Hare Hare" }], phonetic_line: "Ha-re Ra-ma Ha-re Ra-ma", translation_line: "Fill the mind and breath with loving remembrance." },
    ],
  },
  {
    id: "shiva-shambho",
    slug: "shiva-shambho",
    title: "Shiva Shambho",
    level: "Beginner",
    deity_category: "Shiva",
    original_key: "A Minor",
    learning_key: "A Minor",
    scale_type: "Minor",
    tempo: "72 BPM",
    description: "Deep contemplative chant anchored in Natural Minor chords Am, Dm, G and C.",
    meaning: "Honoring Lord Shiva as the auspicious bringer of peace and transformation.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "shiva-shambho-sheet.pdf",
    is_public_preview: false,
    sort_order: 4,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "Am", text: "Jaya Jaya Shiva Shambho · " }, { chord: "Dm", text: "Jaya Jaya Shiva Shambho · " }, { chord: "G", text: "Mahadeva " }, { chord: "C", text: "Shambho" }], phonetic_line: "Ja-ya Ja-ya Shi-va Sham-bho", translation_line: "Victory to the auspicious, peaceful Lord Shiva." },
    ],
  },
  {
    id: "gurudev-daya-karo",
    slug: "gurudev-daya-karo",
    title: "Gurudev",
    level: "Devotional",
    deity_category: "Guru Bhakti",
    original_key: "A Minor",
    learning_key: "A Minor",
    scale_type: "Minor",
    tempo: "68 BPM",
    description: "Humble prayer of gratitude for spiritual guidance and inner clarity.",
    meaning: "Prayer asking the inner teacher for compassion and steadiness.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "gurudev-sheet.pdf",
    is_public_preview: false,
    sort_order: 5,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "Am", text: "Gurudev Kripa Karo · " }, { chord: "G", text: "Deen Bandhu " }, { chord: "F", text: "Daya Karo " }, { chord: "Am", text: "Gurudev" }], phonetic_line: "Gu-ru-dev Kri-pa Ka-ro", translation_line: "Graceful teacher, shower compassion upon this heart." },
    ],
  },
  {
    id: "kali-durge",
    slug: "kali-durge",
    title: "Kali Durge Namo Namah",
    level: "Intermediate",
    deity_category: "Devi",
    original_key: "D Minor",
    learning_key: "A Minor",
    scale_type: "Minor",
    tempo: "78 BPM",
    description: "Empowering chant honoring feminine spiritual strength and protection.",
    meaning: "Repeated salutations to the fierce compassionate Mother.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "kali-durge-sheet.pdf",
    is_public_preview: false,
    sort_order: 6,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "Am", text: "Kali Durge Namo Namah · " }, { chord: "G", text: "Kali Durge Namo Namah · " }, { chord: "F", text: "Uma Parvati " }, { chord: "E", text: "Ananda Ma" }], phonetic_line: "Ka-li Dur-ge Na-mo Na-mah", translation_line: "Salutations to Mother Kali and Durga, embodiment of fearless love." },
    ],
  },
  {
    id: "om-namah-shivaya",
    slug: "om-namah-shivaya",
    title: "Om Namah Shivaya",
    level: "Beginner",
    deity_category: "Shiva",
    original_key: "C Major",
    learning_key: "C Major",
    scale_type: "Major",
    tempo: "64 BPM",
    description: "Five-syllable mantra ideal for beginners building steady left-hand bellows.",
    meaning: "I bow to the auspicious inner consciousness within all beings.",
    cover_image: "/course_images/justprem-kirtan.png",
    audio_url: null,
    bunny_video_id: null,
    pdf_storage_path: "lessons/5.2/lesson-5-2-kirtan-sheets.pdf",
    pdf_file_name: "om-namah-shivaya-sheet.pdf",
    is_public_preview: true,
    sort_order: 7,
    lyrics: [
      { line_order: 1, stanza_label: "Chorus", segments: [{ chord: "C", text: "Om Namah Shivaya · " }, { chord: "F", text: "Om Namah Shivaya · " }, { chord: "G", text: "Hara Hara Bhole " }, { chord: "C", text: "Namah Shivaya" }], phonetic_line: "Om Na-mah Shi-va-ya", translation_line: "I bow to the silent awareness dwelling within." },
    ],
  },
];

export const FALLBACK_SCALES = [
  { id: "major-bilawal", name: "Major (Bilawal Thaat)", scale_type: "Major", intervals: [0, 2, 4, 5, 7, 9, 11], swara_pattern: ["Sa", "Re", "Ga", "Ma", "Pa", "Dha", "Ni"], formula: "T – T – S – T – T – T – S", mood: "Bright, peaceful, devotional sunlight", description: "All pure Shuddha swaras. Ideal foundation for uplifting kirtans.", is_public_preview: true, sort_order: 1 },
  { id: "natural-minor-asavari", name: "Natural Minor (Asavari Thaat)", scale_type: "Minor", intervals: [0, 2, 3, 5, 7, 8, 10], swara_pattern: ["Sa", "Re", "ga", "Ma", "Pa", "dha", "ni"], formula: "T – S – T – T – S – T – T", mood: "Reflective, longing, inward", description: "Komal Ga, Komal Dha and Komal Ni create deep devotional longing.", is_public_preview: false, sort_order: 2 },
  { id: "bhairav", name: "Bhairav Thaat", scale_type: "Raga Scale", intervals: [0, 1, 4, 5, 7, 8, 11], swara_pattern: ["Sa", "re", "Ga", "Ma", "Pa", "dha", "Ni"], formula: "S – A2 – S – T – S – A2 – S", mood: "Early dawn serenity & reverence", description: "Komal Re and Komal Dha against Shuddha Ga and Ni bring morning stillness.", is_public_preview: false, sort_order: 3 },
  { id: "yaman-kalyan", name: "Kalyan Thaat (Yaman)", scale_type: "Raga Scale", intervals: [0, 2, 4, 6, 7, 9, 11], swara_pattern: ["Sa", "Re", "Ga", "Ma′", "Pa", "Dha", "Ni"], formula: "T – T – T – S – T – T – S", mood: "Evening grace & devotion", description: "Tivra Ma lifts the fourth toward Pa with luminous evening warmth.", is_public_preview: false, sort_order: 4 },
];

export const FALLBACK_RAGAS = [
  { id: "raga-yaman", name: "Raga Yaman", thaat: "Kalyan", aroha: "Ni Re Ga Ma′ Dha Ni Sa′", avaroha: "Sa′ Ni Dha Pa Ma′ Ga Re Sa", vadi: "Ga", samvadi: "Ni", time_of_day: "Evening (1st Prahar of Night)", mood: "Devotional grace, calm wonder", description: "One of the most approachable evening ragas for bhajan and harmonium phrasing.", related_scale_id: "yaman-kalyan", is_public_preview: true },
  { id: "raga-bhairav", name: "Raga Bhairav", thaat: "Bhairav", aroha: "Sa re Ga Ma Pa dha Ni Sa′", avaroha: "Sa′ Ni dha Pa Ma Ga re Sa", vadi: "dha", samvadi: "re", time_of_day: "Early Morning (Dawn)", mood: "Grounded peace & majesty", description: "Foundational dawn raga pairing soft oscillation on Komal Re and Komal Dha.", related_scale_id: "bhairav", is_public_preview: false },
  { id: "raga-bhoopali", name: "Raga Bhoopali", thaat: "Kalyan", aroha: "Sa Re Ga Pa Dha Sa′", avaroha: "Sa′ Dha Pa Ga Re Sa", vadi: "Ga", samvadi: "Dha", time_of_day: "Evening", mood: "Clear, bright, childlike joy", description: "Pentatonic evening raga omitting Ma and Ni, wonderful for vocal ear training.", related_scale_id: "major-bilawal", is_public_preview: false },
];

export const FALLBACK_CHORDS = [
  { id: "A-Major", root_note: "A", quality: "Major", symbol: "A", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (A - C# - E)", mood: "Open & steady", description: "Core Module 04 chord: A, C#, E." },
  { id: "A-Minor", root_note: "A", quality: "Minor", symbol: "Am", intervals: [0, 3, 7], fingering: "1 - 3 - 5 (A - C - E)", mood: "Gentle & contemplative", description: "All-white-key minor triad: A, C, E." },
  { id: "B-Major", root_note: "B", quality: "Major", symbol: "B", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (B - D# - F#)", mood: "Radiant & uplifting", description: "Module 04 B Major triad: B, D#, F#." },
  { id: "B-Minor", root_note: "B", quality: "Minor", symbol: "Bm", intervals: [0, 3, 7], fingering: "1 - 3 - 5 (B - D - F#)", mood: "Sweet longing", description: "Module 04 B Minor triad: B, D, F#." },
  { id: "C-Major", root_note: "C", quality: "Major", symbol: "C", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (C - E - G)", mood: "Grounded & bright", description: "Foundational white-key triad: C, E, G." },
  { id: "C-Minor", root_note: "C", quality: "Minor", symbol: "Cm", intervals: [0, 3, 7], fingering: "1 - 3 - 5 (C - D# - G)", mood: "Deep & soulful", description: "C Natural Minor home triad: C, Eb/D#, G." },
  { id: "D-Major", root_note: "D", quality: "Major", symbol: "D", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (D - F# - A)", mood: "Warm & celebratory", description: "Module 04 D Major triad: D, F#, A." },
  { id: "D-Minor", root_note: "D", quality: "Minor", symbol: "Dm", intervals: [0, 3, 7], fingering: "1 - 3 - 5 (D - F - A)", mood: "Prayerful & serene", description: "White-key minor triad: D, F, A." },
  { id: "F-Major", root_note: "F", quality: "Major", symbol: "F", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (F - A - C)", mood: "Expansive IV chord", description: "Essential companion chord in C Major." },
  { id: "G-Major", root_note: "G", quality: "Major", symbol: "G", intervals: [0, 4, 7], fingering: "1 - 3 - 5 (G - B - D)", mood: "Dominant lift (V)", description: "Resolves naturally back to C or Am." },
];

export const FALLBACK_PROGRESSIONS = [
  { id: "prog-1-4-5-1", name: "Devotional Foundation (I – IV – V – I)", scale_quality: "Major", roman_formula: "I – IV – V – I", default_key: "C", chords: ["C", "F", "G", "C"], bpm_suggestion: 72, song_examples: ["Om Namah Shivaya", "Sita Ram Hanuman"], description: "The simplest harmonic cycle for beginner kirtan accompaniment." },
  { id: "prog-1-5-6-4", name: "Sacred Circle (I – V – vi – IV)", scale_quality: "Major", roman_formula: "I – V – vi – IV", default_key: "C", chords: ["C", "G", "Am", "F"], bpm_suggestion: 76, song_examples: ["Hare Krishna Mahamantra", "Om Gan Ganapataye"], description: "Beloved four-chord kirtan cycle blending joy and heartfelt longing." },
  { id: "prog-minor-1-7-6-5", name: "Bhakti Minor Descent (i – VII – VI – V)", scale_quality: "Minor", roman_formula: "i – VII – VI – V", default_key: "A", chords: ["Am", "G", "F", "E"], bpm_suggestion: 68, song_examples: ["Kali Durge", "Gurudev"], description: "Expressive descending minor loop finishing on a bright V chord." },
  { id: "prog-minor-1-4-7-3", name: "Meditative Flow (i – iv – VII – III)", scale_quality: "Minor", roman_formula: "i – iv – VII – III", default_key: "A", chords: ["Am", "Dm", "G", "C"], bpm_suggestion: 72, song_examples: ["Shiva Shambho"], description: "Smooth circle movement from Am through Dm to G and C." },
];

export const FALLBACK_EXERCISES = [
  { id: "ex-sargam-mirror", title: "Shuddha Sargam Mirror Walk", category: "vocal_sargam", difficulty: "Beginner", instructions: "Play Sa Re Ga Ma Pa Dha Ni Sa ascending and descending at 72 BPM while singing each swara cleanly.", recommended_key: "C", recommended_bpm: 72, duration_minutes: 8, is_public_preview: true },
  { id: "ex-abcd-chords", title: "Module 04 Four-Chord Pivot (A, B, C, D)", category: "chord_switching", difficulty: "Beginner", instructions: "Hold each major and minor chord for 4 slow beats, releasing tension before moving fingers.", recommended_key: "C", recommended_bpm: 66, duration_minutes: 10, is_public_preview: false },
  { id: "ex-bellows-breath", title: "Four-Beat Smooth Bellows Continuity", category: "bellows_rhythm", difficulty: "Beginner", instructions: "Hold C Major triad softly without audible gaps when switching bellows direction every 4 beats.", recommended_key: "C", recommended_bpm: 60, duration_minutes: 6, is_public_preview: true },
  { id: "ex-om-gan-flow", title: "Om Gan Ganapataye Transition Drill", category: "kirtan_flow", difficulty: "Beginner", instructions: "Practise moving cleanly between C, F, G and Am with a 72 BPM metronome click.", recommended_key: "C", recommended_bpm: 72, duration_minutes: 12, is_public_preview: false },
];
