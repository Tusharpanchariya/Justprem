/**
 * Stories to tell before a kirtan. Each one is retold for Just Prem from the text named in `ref`.
 * To add one, copy a block, change its id and give it a picture from pictures.ts.
 */
export type StoryBook = "gita" | "bhagavata" | "purana";

export type Story = {
  id: string;
  book: StoryBook;
  title: string;
  ref: string;
  source: string;
  /** Ids from kirtansLevel1.ts. */
  kirtans: string[];
  teaser: string;
  opening: string;
  body: string[];
  verse: { text: string; meaning: string; ref: string };
  question: string;
  picture: string;
  /** The part of the picture that stays in view on a card. */
  focus?: string;
  /** Said under the picture when it shows a related scene. */
  pictureNote?: string;
  sourceNote?: string;
};

/** What the library page gets from /api/student/stories. */
export type StoryLibrary = {
  stories: Story[];
  books: Record<StoryBook, { name: string; note: string }>;
  kirtans: { id: string; title: string; dev: string; iast: string; meaning: string }[];
};

export const STORY_BOOKS: Record<StoryBook, { name: string; note: string }> = {
  gita: {
    name: "Bhagavad Gītā",
    note: "A conversation of seven hundred verses between two friends in a chariot. These are the moments where it turns."
  },
  bhagavata: {
    name: "Bhāgavata Purāṇa",
    note: "The Bhāgavatam. Twelve books of people who loved God in every way a person can: as a child, a mother, a friend, a frightened animal."
  },
  purana: {
    name: "Other Purāṇas",
    note: "Gaṇeśa, Śiva and the Goddess, from the Śiva and Mārkaṇḍeya Purāṇas, and one story the pilgrims of Paṇḍharpūr tell."
  }
};

/** The words of each kirtan of the course. Names come from kirtansLevel1.ts. */
export const STORY_KIRTANS = [
  {
    id: "ganapati-bappa-morya",
    dev: "ॐ गं गणपतये नमः",
    iast: "oṃ gaṃ gaṇapataye namaḥ",
    meaning: "I bow to Gaṇapati, lord of the gaṇas."
  },
  {
    id: "sitaram-sitaram",
    dev: "श्री राम जय राम",
    iast: "śrī rāma jaya rāma",
    meaning: "Revered Rāma, glory to Rāma."
  },
  {
    id: "aadi-parashakti-maa",
    dev: "जगदम्बे माँ",
    iast: "jagadambe mā̃",
    meaning: "O Mother of the world."
  },
  {
    id: "guru-dev-namo",
    dev: "ॐ नमो गुरुदेव नमो",
    iast: "oṃ namo gurudeva namo",
    meaning: "Homage to the divine teacher."
  },
  {
    id: "mahadev-shambho",
    dev: "शिव शिव शम्भो",
    iast: "śiva śiva śambho",
    meaning: "O Śiva, O giver of peace."
  },
  {
    id: "om-mata-kali",
    dev: "ॐ माता काली",
    iast: "oṃ mātā kālī",
    meaning: "Mother Kālī."
  },
  {
    id: "narayani-narayani",
    dev: "ॐ नमो नारायणि",
    iast: "oṃ namo nārāyaṇi",
    meaning: "Homage to you, Nārāyaṇī."
  },
  {
    id: "namah-sri-vitthala",
    dev: "श्री विठ्ठल गिरिधारी",
    iast: "śrī viṭṭhala giridhārī",
    meaning: "Beloved Viṭṭhala, who lifted the mountain."
  },
  {
    id: "radhe-radhe-govinda",
    dev: "राधे राधे गोविन्द",
    iast: "rādhe rādhe govinda",
    meaning: "O Rādhā, O Rādhā, O Govinda."
  },
  {
    id: "om-siddhi-buddhi",
    dev: "ॐ सिद्धि बुद्धि",
    iast: "oṃ siddhi buddhi",
    meaning: "Fulfilment and understanding."
  },
  {
    id: "hare-krishna",
    dev: "हरे कृष्ण",
    iast: "hare kṛṣṇa",
    meaning: "O Hari, O Kṛṣṇa. The great mantra of sixteen names."
  }
];

export const STORIES: Story[] = [
  {
    id: "arjuna-puts-down-his-bow",
    book: "gita",
    title: "Arjuna puts down his bow",
    ref: "Bhagavad Gītā 1.20 to 2.10",
    source: "https://vedabase.io/en/library/bg/2/7/",
    kirtans: [
      "guru-dev-namo"
    ],
    teaser: "The greatest archer of his age cannot stand up. That is where the Gītā begins.",
    opening: "Before we thank our teachers, here is how one friend became a student.",
    body: [
      "Two armies face each other. The conches have sounded. Arjuna, who has never lost his nerve, asks his charioteer for one small thing. Drive me out between them, he says. I want to see who has come.",
      "The charioteer is Kṛṣṇa, his friend. He takes the chariot to the middle of the field and stops.",
      "Arjuna looks. He sees grandfathers. He sees the man who taught him to hold a bow. He sees cousins, uncles, sons and old companions, on this side and on that side. His mouth goes dry. His skin burns. The great bow Gāṇḍīva slides out of his hand and he sits down on the floor of the chariot.",
      "He has good arguments and he uses all of them. Kṛṣṇa listens. When the arguments run out, Arjuna says something he has never said to his friend before. I am confused about what is right. Tell me clearly. I am your student. Teach me.",
      "Then he says, I will not fight, and falls silent.",
      "The text gives us Kṛṣṇa’s face at this moment. Between the two armies, to the man who was grieving, he spoke as if he were smiling.",
      "Everything we call the Bhagavad Gītā comes after that silence."
    ],
    verse: {
      text: "śiṣyas te ’haṃ śādhi māṃ tvāṃ prapannam",
      meaning: "I am your student. Teach me. I have come to you.",
      ref: "Bhagavad Gītā 2.7"
    },
    question: "Who did you first say this to, in your own words?",
    picture: "min07",
    pictureNote: "The painting shows two other archers with their teacher: Rāma and Lakṣmaṇa before the sage Viśvāmitra."
  },
  {
    id: "the-mind-is-like-the-wind",
    book: "gita",
    title: "The mind is like the wind",
    ref: "Bhagavad Gītā 6.10 to 6.47",
    source: "https://vedabase.io/en/library/bg/6/35/",
    kirtans: [
      "hare-krishna"
    ],
    teaser: "Arjuna hears how to meditate and gives the most honest answer in the book.",
    opening: "If your mind has been everywhere today, you are in good company.",
    body: [
      "Kṛṣṇa has been explaining meditation. Find a clean place. Sit neither too high nor too low. Keep the body straight. Let the mind rest in one point, like a lamp in a place without wind.",
      "It is beautiful. Arjuna, who is a practical man, thinks about it and shakes his head.",
      "I don’t see how this could last, he says. The mind is restless, Kṛṣṇa. It is wild and strong and stubborn. You may as well ask me to hold the wind.",
      "Kṛṣṇa could have corrected him. He agrees with him. Yes, he says. There is no doubt about it. The mind is restless and hard to hold. And it can be held, by practice and by letting go.",
      "A little earlier he had said what the practice is. Each time the mind wanders, wherever it wanders, bring it back.",
      "Arjuna has one more question, the one underneath. What about the person who tries and fails? Is he lost, like a torn cloud?",
      "No, my dear one, says Kṛṣṇa. Nobody who does good comes to a bad end. Whatever you have begun is kept for you. You will pick it up again where you left it.",
      "In kirtan the name comes round and round. Each time it comes, there is a place to return to."
    ],
    verse: {
      text: "abhyāsena tu kaunteya vairāgyeṇa ca gṛhyate",
      meaning: "By practice, son of Kuntī, and by letting go, it is held.",
      ref: "Bhagavad Gītā 6.35"
    },
    question: "How many times did you come back today?",
    picture: "dis03",
    pictureNote: "A flock on the wind, painted at the Mughal court."
  },
  {
    id: "a-leaf-a-flower",
    book: "gita",
    title: "A leaf, a flower, a fruit, some water",
    ref: "Bhagavad Gītā 9.22 to 9.34",
    source: "https://vedabase.io/en/library/bg/9/26/",
    kirtans: [
      "namah-sri-vitthala",
      "hare-krishna"
    ],
    teaser: "Kṛṣṇa tells his friend exactly what to bring him.",
    opening: "You did not have to bring anything tonight. Here is why.",
    body: [
      "Halfway through their talk, Kṛṣṇa tells Arjuna about people who perform great rituals. They have studied for years. They pour the soma and say every syllable correctly. They ask for heaven, they receive it and when their merit is spent they come back.",
      "Then his voice changes. He begins to talk about something much smaller.",
      "If someone gives me a leaf with love, he says, or a flower, or a fruit, or a little water, I take it.",
      "Think of what is on that list. A leaf is under any tree. Water costs nothing. He has named what a child can carry and what the poorest house in the village already has. And the word he uses for taking is the ordinary word for eating. I eat it, he says.",
      "He goes on. Whatever you do, whatever you eat, whatever you give, do it as something you are handing to me. I am the same toward all beings. Nobody is hateful to me and nobody is a favourite. But those who come with love are in me and I am in them.",
      "Nobody is turned away from this. He says so, and he names the people his own time kept outside the door.",
      "A voice is also on the list, if you think about it. It is breath and a little water."
    ],
    verse: {
      text: "patraṃ puṣpaṃ phalaṃ toyaṃ yo me bhaktyā prayacchati",
      meaning: "A leaf, a flower, a fruit, water: whoever gives me this with love.",
      ref: "Bhagavad Gītā 9.26"
    },
    question: "What small thing is already in your hands?",
    picture: "lot01"
  },
  {
    id: "the-form-without-edges",
    book: "gita",
    title: "The form without edges",
    ref: "Bhagavad Gītā, chapter 11",
    source: "https://vedabase.io/en/library/bg/11/",
    kirtans: [
      "hare-krishna"
    ],
    teaser: "Arjuna asks to see who his friend really is. Then he asks him to stop.",
    opening: "We are about to sing a name that is easy to say. Arjuna once saw what it holds.",
    body: [
      "Arjuna has been listening for a long time and he asks for one thing more. If you think I can bear it, he says, show me your form.",
      "You cannot see it with those eyes, says Kṛṣṇa. I will give you others.",
      "If a thousand suns rose together in the sky, the text says, that light might be something like it. Arjuna sees the whole world, with all its divisions, standing in one body. Faces and arms on every side. Gods, sages, serpents. No beginning, no middle, no end. He sees the warriors of both armies running into burning mouths as rivers run to the sea.",
      "Who are you? he asks. The answer is one of the hardest lines in the book. I am time.",
      "Arjuna is shaking. And in the middle of his fear he remembers something quite ordinary. He remembers how carelessly he used to call this person. Hey Kṛṣṇa. Hey Yādava. Hey friend. He remembers teasing him at meals and when they were lying about. Forgive me, he says. I did not know. Bear with me as a father bears with his son, as a friend with his friend.",
      "Please, he says, let me see the face I know.",
      "And Kṛṣṇa becomes again what he was, gentle, with a human shape, and lets the frightened man get his breath back. This form, he says, is hard to see. Study will not show it to you, nor gifts, nor hard discipline. Love will."
    ],
    verse: {
      text: "he kṛṣṇa he yādava he sakheti",
      meaning: "Hey Kṛṣṇa, hey Yādava, hey friend.",
      ref: "Bhagavad Gītā 11.41"
    },
    question: "When you call this name, are you nearer to awe or to friendship?",
    picture: "kri03"
  },
  {
    id: "the-last-word",
    book: "gita",
    title: "Do not grieve",
    ref: "Bhagavad Gītā 18.63 to 18.78",
    source: "https://vedabase.io/en/library/bg/18/66/",
    kirtans: [
      "guru-dev-namo",
      "hare-krishna"
    ],
    teaser: "After seven hundred verses, Kṛṣṇa says what he meant all along.",
    opening: "This is how the long conversation ends. It is a good way to end an evening too.",
    body: [
      "Kṛṣṇa has taught work and knowledge, breath and stillness, the whole ladder. Now he says something teachers seldom say. I have told you everything. Think it over, all of it. Then do as you wish.",
      "He leaves Arjuna free. And then, as if he cannot quite leave it there, he speaks again.",
      "Listen once more, he says, to the most secret word of all. I am telling you because you are dear to me. Keep your mind with me. Love me. Bow to me. You will come to me. I promise you this, because I love you.",
      "Put down every other support and come to me alone for shelter. I will free you. Do not grieve.",
      "The Gītā began with a man who could not stop grieving. These are the words that answer him.",
      "Have you heard? asks Kṛṣṇa. Has your confusion gone?",
      "It has gone, says Arjuna. I remember. I am standing. I will do what you say.",
      "Far away in the palace, Sañjaya has been repeating every word to the blind king. When it is over he does not explain anything. He says that the hair is standing up on his body, and that he remembers it again and again, and that again and again he is glad."
    ],
    verse: {
      text: "ahaṃ tvāṃ sarva-pāpebhyo mokṣayiṣyāmi mā śucaḥ",
      meaning: "I will free you from all that weighs on you. Do not grieve.",
      ref: "Bhagavad Gītā 18.66"
    },
    question: "What could you set down before you go home tonight?",
    picture: "kri04",
    pictureNote: "Kṛṣṇa with the flute, the form his friends knew."
  },
  {
    id: "narada-the-servant-girls-son",
    book: "bhagavata",
    title: "Nārada, the servant woman’s son",
    ref: "Bhāgavata Purāṇa 1.5.23 to 1.6.38",
    source: "https://vedabase.io/en/library/sb/1/6/",
    kirtans: [
      "guru-dev-namo"
    ],
    teaser: "How a small boy who washed dishes became the singer of the three worlds.",
    opening: "The patron of everyone who sings from place to place started like this.",
    body: [
      "Everybody knows Nārada, who wanders between the worlds with his vīṇā. Once the sage Vyāsa was sad and could not say why, and to console him Nārada told him where he came from.",
      "In an earlier life, he said, I was the son of a servant woman. One year some wandering sages stopped with us for the rains, and I was the boy who served them. I was quiet. I didn’t play much. They were kind to me. Once, with their permission, I ate what was left on their plates.",
      "Every day they sang about Kṛṣṇa and I listened. That was all that happened. By the end of the rains I loved what they loved. Before they left they taught me what they knew, because they were sorry to leave a child with nothing.",
      "I was five years old and I was all my mother had. One night she went out to milk the cow and a snake bit her. So I walked north, through towns and forests, until I was tired. I drank from a river, sat down under a great fig tree and did what the sages had shown me.",
      "And he came. He appeared in my heart, and I wept. Then he was gone, and I could not find him again, however hard I tried.",
      "I heard a voice. You will not see me again in this life, it said. I showed myself once so that you would long for me. That longing will bring you.",
      "Since then I sing, said Nārada. And when I sing, he comes quickly, as if somebody had called him."
    ],
    verse: {
      text: "āhūta iva me śīghraṃ darśanaṃ yāti cetasi",
      meaning: "As if called, he comes quickly and shows himself in my heart.",
      ref: "Bhāgavata Purāṇa 1.6.33"
    },
    question: "Whose singing did you overhear, before you ever sang yourself?",
    picture: "min06",
    pictureNote: "The painting shows another forest hermitage, from the Rāmāyaṇa."
  },
  {
    id: "dhruva-and-the-lap",
    book: "bhagavata",
    title: "Dhruva, who wanted his father’s lap",
    ref: "Bhāgavata Purāṇa 4.8 to 4.9",
    source: "https://vedabase.io/en/library/sb/4/8/",
    kirtans: [
      "guru-dev-namo"
    ],
    teaser: "A five year old walks into the forest, angry and hurt, to find God.",
    opening: "You can come to this practice for the wrong reason. Dhruva did.",
    body: [
      "A king had two wives, and he loved one of them more. One day her son was sitting on his lap. The other boy, Dhruva, five years old, tried to climb up too.",
      "His stepmother stopped him. You are not my child, she said. If you want that place, go and pray to be born again as my son. The king heard it and said nothing.",
      "Dhruva ran to his mother with his lips trembling. She held him and could not fix it. Don’t wish harm on anyone, she told him. What she said is hard, but there is some truth in it. Go to the one whose eyes are like lotus petals. I don’t know who else can take this pain away.",
      "So he went. On the way he met Nārada, who tried to send him home. You are little, he said. Go and play. Dhruva said, my heart has a hole in it and your good advice does not stay in. Then Nārada taught him a mantra and showed him where to sit, by the Yamunā.",
      "Dhruva sat for months. He sat so still that the whole world held its breath. One day the light he was watching inside him vanished. He opened his eyes in alarm, and there was the Lord, standing in front of him.",
      "The boy wanted to say something and had no words. The Lord touched his cheek with his conch, and he began to sing.",
      "He was given everything he had come for, and a place among the stars that does not move. He walked home thoughtful. I met the one who can give anything, he said, and I asked him for husks of rice.",
      "At the gate his father was waiting, and wept, and took him in his arms."
    ],
    verse: {
      text: "yo ’ntaḥ praviśya mama vācam imāṃ prasuptāṃ sañjīvayati",
      meaning: "He has entered me and woken my voice, which was asleep.",
      ref: "Bhāgavata Purāṇa 4.9.6"
    },
    question: "What first brought you here, and is it still the reason you stay?",
    picture: "pap04",
    pictureNote: "Indigo paper scattered with gold, for the star that does not move."
  },
  {
    id: "hanuman-still-singing",
    book: "bhagavata",
    title: "Hanumān is still singing",
    ref: "Bhāgavata Purāṇa 5.19.1 to 5.19.8",
    source: "https://vedabase.io/en/library/sb/5/19/",
    kirtans: [
      "sitaram-sitaram"
    ],
    teaser: "The war is long over. In a far country, one listener has not gone home.",
    opening: "Somewhere, the text says, this song has never stopped.",
    body: [
      "We know Hanumān from the great days. He leapt over the sea. When Lakṣmaṇa lay dying and Hanumān could not tell which herb would heal him, he brought the whole mountain.",
      "The Bhāgavatam shows him later. The war has been won, the king has been crowned and that whole age has passed. In a country called Kimpuruṣa, Hanumān is sitting with the people who live there. The Gandharvas, who are the musicians of heaven, are singing the story of Rāma. Hanumān is listening. He was there for all of it, and he listens as if he had never heard it.",
      "Then he sings himself. What pleases Rāma? he asks. High birth does not. Nor beauty, nor clever talk, nor a quick mind, nor belonging to the right people. We were creatures of the forest and had none of these. And he made us his friends.",
      "That is the thing he cannot get over. All the leaping and the mountain are nothing to him beside it. He took us as friends.",
      "So anyone may love him, Hanumān says. A god or a demon, a monkey or a human being. With your whole self, love Rāma. He remembers the smallest kindness.",
      "And he goes on listening. The song has a long way to go."
    ],
    verse: {
      text: "suro ’suro vāpy atha vānaro naraḥ … bhajeta rāmam",
      meaning: "God or demon, monkey or human being, let anyone love Rāma.",
      ref: "from Bhāgavata Purāṇa 5.19.8"
    },
    question: "Who made you a friend when you had nothing to offer?",
    picture: "dis04",
    pictureNote: "An earlier moment, from the Rāmāyaṇa: Hanumān brings the mountain."
  },
  {
    id: "ajamila-calls-his-son",
    book: "bhagavata",
    title: "Ajāmila calls his son",
    ref: "Bhāgavata Purāṇa 6.1.21 to 6.2.49",
    source: "https://vedabase.io/en/library/sb/6/2/",
    kirtans: [
      "hare-krishna",
      "narayani-narayani"
    ],
    teaser: "A dying man shouts for his little boy, and somebody else hears his name.",
    opening: "Do you have to be pure to sing the name? Here is a very old answer.",
    body: [
      "Ajāmila had been a good young man. Then his life went another way. He left his wife and his old parents. He cheated and he stole, and this went on until he was eighty-eight.",
      "He had ten sons, and the youngest was only a baby, just beginning to talk. The old man adored him. When he ate he fed the child. When he drank he held the cup for him. All day long he called him. The boy’s name was Nārāyaṇa.",
      "Then death came. Ajāmila saw three terrible figures with ropes in their hands. He was frightened, and his boy was playing a little way off, and he did what he always did. He called him, loudly, with all the breath he had. Nārāyaṇa!",
      "Four others came at once, shining, dressed in yellow. They stood in the way. Let him go, they said.",
      "He is a thief, said the ones with the ropes. He never made up for any of it. That was true. The four answered that he had said the name. It does not matter that he meant his son. A fire burns the grass, whether or not you know that it is fire. A medicine works on someone who has no idea what it is.",
      "They let him go. Ajāmila lay there and understood what he had heard, and he was ashamed of his life and also very happy. He got up. He went to the Gaṅgā and spent his last days there, and this time when he said the name he knew who he was calling."
    ],
    verse: {
      text: "vaikuṇṭha-nāma-grahaṇam aśeṣāgha-haraṃ viduḥ",
      meaning: "To take the Lord’s name, they say, carries away all wrong.",
      ref: "Bhāgavata Purāṇa 6.2.14"
    },
    question: "Which name do you call without thinking?",
    picture: "c155590",
    pictureNote: "Viṣṇu, who is Nārāyaṇa, flies with Lakṣmī on Garuḍa."
  },
  {
    id: "prahlada-and-the-pillar",
    book: "bhagavata",
    title: "Prahlāda and the pillar",
    ref: "Bhāgavata Purāṇa 7.5 to 7.9",
    source: "https://vedabase.io/en/library/sb/7/5/",
    kirtans: [
      "hare-krishna"
    ],
    teaser: "A king who hates God asks his small son what he learned at school.",
    opening: "The nine ways of loving God come to us from a child at school.",
    body: [
      "Hiraṇyakaśipu had conquered the worlds, and he hated Viṣṇu, who had killed his brother. He had a son called Prahlāda. One day he took the boy on his lap and asked him kindly, what is the best thing you have learned at school?",
      "Prahlāda told him. To hear about Viṣṇu, to sing of him and to remember him. To serve his feet, to worship him and to bow to him. To be his servant, to be his friend and to give him one’s whole self. I think that is the best thing anyone can learn.",
      "His father threw him to the floor.",
      "What followed was terrible, and none of it worked. Elephants did not hurt the boy, nor snakes, nor poison, nor fire. The king began to be afraid of his own child. And Prahlāda never learned to hate him. In the breaks between lessons he sat with the other children and told them to be kind to everything that lives.",
      "In the end the king shouted at him. This God of yours who is everywhere! Is he in this pillar? And he struck it with his fist.",
      "The sound cracked the sky. Out of the stone came a form no one had ever seen, neither lion nor man. The king had power over almost everything, and he did not have power over that.",
      "Afterwards the fury would not stop. The gods were afraid to come close. Even Lakṣmī was afraid. So they asked the child, and he went up quietly and bowed. And the terrible hand came down, softly, on his head."
    ],
    verse: {
      text: "śravaṇaṃ kīrtanaṃ viṣṇoḥ smaraṇaṃ pāda-sevanam",
      meaning: "To hear of Viṣṇu, to sing of him, to remember him, to serve his feet.",
      ref: "Bhāgavata Purāṇa 7.5.23"
    },
    question: "Of the nine ways, which one comes to you by itself?",
    picture: "m845240",
    pictureNote: "A drawing for a Bhāgavata series: the king sends his soldiers against his son."
  },
  {
    id: "gajendra-lifts-a-lotus",
    book: "bhagavata",
    title: "Gajendra lifts a lotus",
    ref: "Bhāgavata Purāṇa 8.2 to 8.4",
    source: "https://vedabase.io/en/library/sb/8/3/",
    kirtans: [
      "narayani-narayani",
      "hare-krishna"
    ],
    teaser: "The king of the elephants has one breath left and a flower in his trunk.",
    opening: "There is a kind of singing that starts when we have tried everything else.",
    body: [
      "Gajendra was the king of the elephants. On a hot day he led his whole family down to a lake full of lotuses. He drank, he poured water over his wives and his calves, he was happy and he did not look around him.",
      "Something took hold of his leg. It was a crocodile, and it was stronger in the water than he was. He pulled toward the land and it pulled him back. The other elephants tried to help and could not. The struggle went on for a thousand years. The crocodile was at home there and grew stronger. The elephant grew tired.",
      "There came a day when he understood that his strength would not save him, nor his family, nor his name. And a prayer rose in him. He had learned it in another life, when he was a man and a king, and he had forgotten that he knew it.",
      "He did not call on any god by name. He called to the one from whom all this comes, in whom it rests, whoever that may be. Come to me, he said. I have no other shelter.",
      "And he saw him in the sky, coming on the wings of Garuḍa. The water was almost over his head. He pulled a lotus from the lake, lifted it as high as his trunk would reach and with great difficulty got the words out. Nārāyaṇa, teacher of all, I bow to you.",
      "The Lord did not wait for Garuḍa to land. He jumped down, took hold of the elephant and drew him out of the lake, crocodile and all. And the crocodile was set free as well. He too had been somebody else once, under a curse, waiting for that hand."
    ],
    verse: {
      text: "nārāyaṇākhila-guro bhagavan namas te",
      meaning: "Nārāyaṇa, teacher of all, my Lord, I bow to you.",
      ref: "Bhāgavata Purāṇa 8.3.32"
    },
    question: "What would you lift up, if you had only one breath?",
    picture: "c114208"
  },
  {
    id: "shiva-drinks-the-poison",
    book: "bhagavata",
    title: "Śiva drinks the poison",
    ref: "Bhāgavata Purāṇa 8.7.18 to 8.7.46",
    source: "https://vedabase.io/en/library/sb/8/7/",
    kirtans: [
      "mahadev-shambho"
    ],
    teaser: "Everyone wanted the nectar. The poison came up first.",
    opening: "Śambhu means the one from whom well-being comes. This is what it cost him.",
    body: [
      "The gods and the demons were churning the ocean of milk together. They used a mountain for the stick and a great serpent for the rope. They were doing it for nectar, which would make them live for ever.",
      "What came up first was poison. It spread in every direction, up and down, and nothing could hold it. Everyone let go of the rope. They ran to Kailāsa, where Śiva was sitting quietly with his wife Bhavānī.",
      "He had not asked for nectar. He had no part in any of it. He looked at them, and at the frightened creatures of the whole world behind them, and he turned to her.",
      "Look how they are suffering, he said. They want so much to live. Whoever has strength should protect those who have none. When someone is kind to living beings, Hari is glad, and when he is glad, so am I. So let me drink this. May it be well with all of them.",
      "Bhavānī knew who he was, and she agreed.",
      "He took the poison that covered the world and gathered it into the palm of one hand, and he drank it. It left a blue mark on his throat. The text says that on him it became an ornament.",
      "And then it says something about good people in general. They burn, it says, with the pain of others. That is the highest worship there is."
    ],
    verse: {
      text: "tapyante loka-tāpena sādhavaḥ prāyaśo janāḥ",
      meaning: "Good people, most often, burn with the pain of the world.",
      ref: "Bhāgavata Purāṇa 8.7.44"
    },
    question: "Who has quietly swallowed something hard so that you could be well?",
    picture: "c130218"
  },
  {
    id: "two-fingers-short",
    book: "bhagavata",
    title: "Two fingers short",
    ref: "Bhāgavata Purāṇa 10.9",
    source: "https://vedabase.io/en/library/sb/10/9/",
    kirtans: [
      "radhe-radhe-govinda"
    ],
    teaser: "Yaśodā tries to tie up her naughty boy. Every rope in the village is too short.",
    opening: "One morning, the one nobody can hold was tied up with kitchen rope.",
    body: [
      "One morning Yaśodā was churning butter and singing to herself about the things her little boy got up to. The boy came and wanted to be fed, so she stopped and took him on her lap. Then the milk on the fire began to boil over. She put him down and ran.",
      "Kṛṣṇa was furious. He bit his lip, picked up a stone and broke the butter pot. When she came back there was butter everywhere and no child. She followed the footprints. He was sitting on an upturned mortar, feeding butter to a monkey and looking over his shoulder.",
      "She came up behind him with a stick. He saw her, jumped down and ran. Yogis cannot reach him with years of meditation, and Yaśodā chased him round the yard until the flowers fell out of her hair. She caught him. He cried and rubbed his eyes and the black kohl ran down his face. So she threw away the stick and thought, I will just tie him to the mortar.",
      "The rope was too short by two fingers. She fetched another and tied it on. Two fingers short. She used all the rope in the house. The neighbours came to watch and laughed, and she laughed too, and it was still two fingers short.",
      "By now she was hot and tired and her hair was coming down. He looked at her, saw how hard she was trying and let himself be tied.",
      "Some teachers say that the two fingers are these. One is our effort. The other is his kindness."
    ],
    verse: {
      text: "evaṃ sandarśitā hy aṅga hariṇā bhṛtya-vaśyatā",
      meaning: "So Hari showed, dear king, how he gives himself into the hands of those who serve him.",
      ref: "Bhāgavata Purāṇa 10.9.19"
    },
    question: "Where have you been trying hard, two fingers short?",
    picture: "m37939"
  },
  {
    id: "how-govinda-got-his-name",
    book: "bhagavata",
    title: "How Govinda got his name",
    ref: "Bhāgavata Purāṇa 10.24 to 10.27",
    source: "https://vedabase.io/en/library/sb/10/27/",
    kirtans: [
      "radhe-radhe-govinda"
    ],
    teaser: "A boy, a hill, seven days of rain and a cow who came to say thank you.",
    opening: "We are going to sing the name Govinda. A cow gave it to him.",
    body: [
      "The village was getting ready for the yearly offering to Indra, who sends the rain. Kṛṣṇa, who was still a boy, asked his father what it was for. Then he said what he thought. We are not city people. We live in the forest, among the hills. Our cows and this hill take care of us. Why don’t we thank them?",
      "So they did. They cooked for everybody. They fed the dogs and gave grass to the cows. In their best clothes, singing, they walked around Govardhana, their hill.",
      "Indra was insulted. He sent the clouds that are kept for the end of the world. Rain fell in columns, then wind, then hail. The cows bent over their calves. The people came to Kṛṣṇa, shivering.",
      "He put his hand under the hill and lifted it, as easily as a child picks a mushroom. Come in underneath, he called. Mother, father, all of you, bring the cows. Don’t be afraid that it will fall.",
      "He stood there for seven days. There was room for everyone. They looked at him, and the text says that he did not take one step.",
      "When it was over Indra came to him alone and laid his crown at his feet. With him came Surabhi, the mother of all cows. You are our Indra now, she told him, and bathed him in her own milk. And they called him Govinda, the one who finds the cows and looks after them.",
      "It is a cowherd’s name. It smells of grass and rain."
    ],
    verse: {
      text: "abhyasiñcata dāśārhaṃ govinda iti cābhyadhāt",
      meaning: "He bathed Kṛṣṇa and called him by the name Govinda.",
      ref: "Bhāgavata Purāṇa 10.27.23"
    },
    question: "What in your own place takes care of you, and when did you last thank it?",
    picture: "c314439",
    focus: "100% 40%"
  },
  {
    id: "the-gopis-ask-the-trees",
    book: "bhagavata",
    title: "The gopīs ask the trees",
    ref: "Bhāgavata Purāṇa 10.29.42 to 10.32.22",
    source: "https://vedabase.io/en/library/sb/10/30/",
    kirtans: [
      "radhe-radhe-govinda"
    ],
    teaser: "He disappears in the middle of the dance. They sing until he comes back.",
    opening: "This is where kirtan begins for many who love Kṛṣṇa: in a forest at night, looking for him.",
    body: [
      "It was a full moon in autumn. Kṛṣṇa had played his flute, and the women of the village had left everything and come to the forest to dance with him. They were happy. Each of them began to think that she was someone special. And he was gone.",
      "They sang his name loudly and went from grove to grove like people out of their minds. They asked the trees. Fig tree, have you seen him? Tulasī, you who are so dear to him, did he come this way? They asked the deer. They asked the earth why her grass was standing on end, whether he had stepped there.",
      "They missed him so much that they began to become him. One walked the way he walks. One held up her shawl and said, don’t be afraid of the rain, I am holding the hill.",
      "Then they found his footprints, and beside them a second pair. He had gone with one girl alone. They followed, and found her by herself in the wood, crying. He had left her too. They took her with them.",
      "When the moonlight ended and the trees grew too dark they turned back. They sat down together on the sand by the river and sang to him. They longed for him to come, and the song was all they had of him.",
      "And he was there, smiling, among them. They stood up all at once, as a body does when its breath returns. I could not repay you, he told them, in the lifetime of a god. Let your own goodness be the payment.",
      "The Bhāgavatam does not tell us the name of the one he walked with. Those who sing in Vṛndāvana have always known it. They call her Rādhā."
    ],
    verse: {
      text: "tava kathāmṛtaṃ tapta-jīvanaṃ … bhuvi gṛṇanti ye bhūri-dā janāḥ",
      meaning: "Your story is nectar, life for those who burn. Those who sing it on this earth give the greatest gift.",
      ref: "from Bhāgavata Purāṇa 10.31.9"
    },
    question: "Is there someone you sing to because you miss them?",
    picture: "kri07"
  },
  {
    id: "rukmini-writes-a-letter",
    book: "bhagavata",
    title: "Rukmiṇī writes a letter",
    ref: "Bhāgavata Purāṇa 10.52.21 to 10.53.57",
    source: "https://vedabase.io/en/library/sb/10/52/",
    kirtans: [
      "namah-sri-vitthala"
    ],
    teaser: "She has never seen him. She has only heard people sing about him.",
    opening: "In Paṇḍharpūr she stands close to Viṭṭhala and is called Rakhumāī. Here she is as a girl.",
    body: [
      "Travellers used to come to the palace in Vidarbha, and they sang about Kṛṣṇa. The king’s daughter Rukmiṇī listened. That was how she chose him. Kṛṣṇa had heard about her too, and he had chosen her.",
      "Her brother hated him. He arranged for her to marry a prince called Śiśupāla, and the day was set. So Rukmiṇī called an old brahmin whom she trusted and sent him across the country with a letter.",
      "Most beautiful in all the worlds, it began, I have heard about you. What people say of you goes in at the ear and takes away the body’s pain. My mind has gone to you and it is not ashamed.",
      "Then she became practical. The wedding is tomorrow, she wrote. The day before it I go out of the city on foot to the temple of the Goddess. Come there.",
      "Kṛṣṇa took the old man’s hand and laughed with joy. I can’t sleep either, he said. They drove all night.",
      "In the morning Rukmiṇī was waiting. Nobody came. She counted her faults. She closed her eyes, which were full of tears. Then the brahmin was standing there, and she looked at his face and knew.",
      "She walked to the temple in silence. Mother, she prayed, let it be him. When she came out, all the kings were staring at her. She was looking past them. She found him, and as she went toward his chariot he lifted her up beside him and they drove away through the middle of them all."
    ],
    verse: {
      text: "śrutvā guṇān bhuvana-sundara śṛṇvatāṃ te",
      meaning: "Most beautiful in all the worlds, I have heard what you are.",
      ref: "Bhāgavata Purāṇa 10.52.37"
    },
    question: "What have you loved from hearing about it, before you ever saw it?",
    picture: "kri08"
  },
  {
    id: "sudamas-handful-of-rice",
    book: "bhagavata",
    title: "Sudāmā’s handful of rice",
    ref: "Bhāgavata Purāṇa 10.80 to 10.81",
    source: "https://vedabase.io/en/library/sb/10/81/",
    kirtans: [
      "hare-krishna"
    ],
    teaser: "He is ashamed of the present he has brought. Kṛṣṇa pulls it out of his clothes.",
    opening: "Kṛṣṇa had an old school friend who was very poor.",
    body: [
      "When they were boys, Kṛṣṇa and Sudāmā lived in the same teacher’s house. Then one went to live in a palace and the other became a poor brahmin with a hungry wife.",
      "Go and see him, she said. He is your friend. He will help us. Sudāmā did not want to ask for anything. But he thought, at least I will see him. Is there anything in the house that I could take? She went to the neighbours and begged four handfuls of flattened rice, and tied them in a torn cloth.",
      "Kṛṣṇa was sitting with the queen when he saw a thin man in rags far off at the door. He jumped up, ran to him and held him, and tears ran down his face. He seated him on his own bed. He washed his feet. The queen herself fanned him. The whole palace wondered who this could be.",
      "They held hands and talked about school. Do you remember when we went for firewood and the storm came? We lost our way and held on to each other all night in the dark.",
      "Then Kṛṣṇa looked at him and smiled. What have you brought me from home? Sudāmā looked at the golden room. He lowered his head and said nothing. Kṛṣṇa saw the little bundle and pulled it out himself. What is this? My friend, this is my favourite! And he ate a handful.",
      "Sudāmā walked home the next day. He had not asked for anything and nothing had been said. He was perfectly happy. He held me in his arms, he thought. Me.",
      "Where his hut had been there was a palace, and his wife came running out of it. He lived there for the rest of his life without holding on to any of it. What he asked for, from then on, was to be that friend again, in every life."
    ],
    verse: {
      text: "tad ahaṃ bhakty-upahṛtam aśnāmi prayatātmanaḥ",
      meaning: "What is brought to me with love, by someone who gives from the heart, I eat.",
      ref: "Bhāgavata Purāṇa 10.81.4, the same words as Gītā 9.26"
    },
    question: "What are you hiding because you think it is too small to give?",
    picture: "kri10",
    sourceNote: "The Bhāgavatam calls him only “a certain brahmin, a friend of Kṛṣṇa”. The name Sudāmā comes from later tradition."
  },
  {
    id: "the-boy-at-the-door",
    book: "purana",
    title: "The boy at the door",
    ref: "Śiva Purāṇa, Rudra-saṃhitā, Kumāra-khaṇḍa 13 to 18",
    source: "https://www.wisdomlib.org/hinduism/book/shiva-purana-english/d/doc226133.html",
    kirtans: [
      "ganapati-bappa-morya"
    ],
    teaser: "Why we sing to Gaṇeśa first.",
    opening: "We begin with Gaṇeśa. It was his mother who insisted.",
    body: [
      "Everyone on Kailāsa obeyed Śiva. Pārvatī’s friends pointed this out to her. All these guards are his, they said. You should have somebody of your own.",
      "She thought about it. One day, while she was bathing, she took the paste from her own skin and shaped a boy. She dressed him and kissed him. You are my son, she said. There is no one else who is only mine. She gave him a stick and asked him to watch the door.",
      "Soon Śiva came home. The boy did not know him. My mother is bathing, he said. You can’t go in. Śiva told him who he was. The boy held up his stick.",
      "The guards came and he beat them. The gods came, and he stood where his mother had put him. He was so brave that Viṣṇu praised him in the middle of the fight. And then, in anger, Śiva cut off his head.",
      "When Pārvatī heard it, her grief shook the worlds. Powers rose out of her that could have ended everything. The gods came and bowed, terrified. Give my son his life, she said. And give him a place of honour among you. Then there will be peace.",
      "Go north, said Śiva, and bring the head of the first one you meet. They met an elephant with a single tusk. They joined the head to the body and sprinkled water on it, and the boy sat up as if he had been asleep.",
      "His mother took him in her arms. Śiva laid a hand on his head. This is my son too, he said. From today he is worshipped before all of us. And the boy, who had stood at one door, became the keeper of every beginning."
    ],
    verse: {
      text: "oṃ gaṃ gaṇapataye namaḥ",
      meaning: "Om. I bow to Gaṇapati, the lord of the gaṇas.",
      ref: "The mantra of the kirtan"
    },
    question: "What are you at the threshold of?",
    picture: "c162532",
    focus: "50% 25%",
    sourceNote: "The Purāṇas tell Gaṇeśa’s birth in several ways. The Śiva Purāṇa itself says so before it tells this one."
  },
  {
    id: "the-race-around-the-world",
    book: "purana",
    title: "The race around the world",
    ref: "Śiva Purāṇa, Rudra-saṃhitā, Kumāra-khaṇḍa 19 to 20",
    source: "https://www.wisdomlib.org/hinduism/book/shiva-purana-english/d/doc226139.html",
    kirtans: [
      "om-siddhi-buddhi",
      "ganapati-bappa-morya"
    ],
    teaser: "One brother flies around the earth. The other asks his parents to sit down.",
    opening: "Siddhi and Buddhi are two names. This is the day Gaṇeśa married them.",
    body: [
      "Śiva and Pārvatī had two sons, and both of them wanted to be married first. I will. No, I will. It went on all day.",
      "Their parents thought of a test. You are equally dear to us, they said. Go around the whole earth. Whoever comes back first will be married first.",
      "Kārttikeya was off before they had finished speaking.",
      "Gaṇeśa stood where he was. He is large, and he knows himself. I could walk a mile or two, he thought. He went and bathed. Then he came back and set out two seats. Mother, father, please sit down.",
      "They sat down. He worshipped them. He walked around them seven times and bowed to them seven times. Now, he said, please arrange my wedding.",
      "His parents were amused. First go around the earth, they said. Your brother has already left.",
      "I have been around it, said Gaṇeśa. Seven times. Is it not written that whoever honours his mother and father and walks around them has gone around the earth? Other holy places are far away. This one is at home. If I am wrong, then the scriptures are wrong, and you had better tell them.",
      "They laughed, and they could not find the mistake. So Gaṇeśa was married to two sisters, Siddhi, who is fulfilment, and Buddhi, who is understanding.",
      "Kārttikeya came home from his long journey and found it was over. He was hurt, and he went away to live on a mountain of his own. The story does not hide this. His parents loved him, and they still go to visit him there."
    ],
    verse: {
      text: "oṃ siddhi buddhi",
      meaning: "Fulfilment and understanding.",
      ref: "The words of the kirtan"
    },
    question: "What are you travelling far to find that may be sitting at home?",
    picture: "m849524"
  },
  {
    id: "parvati-will-not-leave",
    book: "purana",
    title: "Pārvatī answers the stranger",
    ref: "Śiva Purāṇa, Rudra-saṃhitā, Pārvatī-khaṇḍa 22 to 28",
    source: "https://www.wisdomlib.org/hinduism/book/shiva-purana-english/d/doc226092.html",
    kirtans: [
      "mahadev-shambho"
    ],
    teaser: "A visitor tells her everything that is wrong with Śiva. She has heard enough.",
    opening: "This is a love story, and it begins with a long silence.",
    body: [
      "Pārvatī, the daughter of the mountain, loved Śiva, and Śiva had shut his eyes to the world. Her mother begged her to stay at home. She took off her fine clothes, put on bark and went up to the place where he used to sit.",
      "She planted trees there and watered them every day. In summer she sat among fires, in the rains on bare rock and in winter in the water. She repeated five syllables. First she lived on fruit, then on leaves. Then she gave up even the leaves. The years went by and he did not come.",
      "One day an old brahmin visited her. What is a girl like you doing here? he asked. She told him the name of the one she loved.",
      "Him? said the brahmin. I know him well. He wears snakes. He has ashes all over him from the burning ground. Nobody knows his family. His friends are ghosts, he owns one bull and he hasn’t a thing to wear. You are giving away gold and asking for glass.",
      "She was shaking with anger. You say you know him, she said, and you don’t know him at all. The one who gives everything has no need to own anything. Ash that has touched him is worn by the gods on their heads. And however he looks, he is the one I love.",
      "The old man opened his mouth again. Come, she said to her friend. It is wrong to say such things, and wrong to sit and listen. She turned to go.",
      "A hand held hers. The brahmin was not there any more. Where will you go, said Śiva, and leave me? You have won me. From today I am yours.",
      "And all the years of tiredness, the text says, fell from her like something old."
    ],
    verse: {
      text: "namaḥ śivāya",
      meaning: "Homage to Śiva. These are the five syllables she repeated.",
      ref: "The five-syllabled mantra"
    },
    question: "What do you love that you no longer need to explain?",
    picture: "min03"
  },
  {
    id: "the-mother-made-of-light",
    book: "purana",
    title: "The Mother made of light",
    ref: "Mārkaṇḍeya Purāṇa, Devī-māhātmya 2 to 4",
    source: "https://www.wisdomlib.org/hinduism/book/the-markandeya-purana/d/doc117157.html",
    kirtans: [
      "aadi-parashakti-maa"
    ],
    teaser: "The gods have lost everything. What they still have, they put together.",
    opening: "We are about to call her Mother of the world. This is how the gods first saw her.",
    body: [
      "There was a war that lasted a hundred years, and the gods lost it. Mahiṣa, the buffalo demon, took heaven for himself. The Sun, the Wind, the Moon, all of them had lost their work, and they wandered on the earth like ordinary people.",
      "They went to Śiva and Viṣṇu and told them everything. And as they listened, a light broke from Viṣṇu’s face, and from Śiva’s, and from Brahmā’s. Light came out of Indra, and out of every one of the gods. It ran together. It stood there like a burning mountain and filled the sky.",
      "Then it drew into one, and it was a woman.",
      "They gave her what they had. Śiva gave a trident out of his trident. The Ocean gave lotuses that never fade. The Mountain gave a lion. The Sun poured his rays into her skin. None of them could have won alone, and she held what belonged to all of them.",
      "She laughed, and the sea shook. The gods cried out, victory!",
      "Mahiṣa came at her as a buffalo, and then as a lion, a man, an elephant and a buffalo again. She was in no hurry. Roar, she told him, roar while I finish my drink. Soon it will be the gods who roar. And she leapt up and pinned him with her foot, and it was over.",
      "The heavenly singers sang and the gods bowed down, with the hair rising on their bodies. They had asked for a weapon. What they had been given was a mother."
    ],
    verse: {
      text: "prasīda mātar jagato ’khilasya",
      meaning: "Be gracious, Mother of the whole world.",
      ref: "Devī-māhātmya 11.3"
    },
    question: "What strength appears only when you put it together with others?",
    picture: "c136475"
  },
  {
    id: "kali-on-the-battlefield",
    book: "purana",
    title: "Kālī drinks every drop",
    ref: "Mārkaṇḍeya Purāṇa, Devī-māhātmya 7 to 8",
    source: "https://www.wisdomlib.org/hinduism/book/the-markandeya-purana/d/doc117166.html",
    kirtans: [
      "om-mata-kali"
    ],
    teaser: "Every drop of his blood becomes another enemy. So she lets none of it fall.",
    opening: "People are sometimes afraid of Kālī. This is the story of whom she fights for.",
    body: [
      "The Goddess was sitting on a golden peak of the Himālaya, smiling a little, when two generals named Caṇḍa and Muṇḍa came to drag her away by force.",
      "Her face grew dark as ink. And out of her forehead stepped Kālī, thin and terrible, in a tiger skin and a garland of skulls, with her tongue out and her eyes deep and red. Her roar filled the sky. She went through that army like a storm. Then she came back laughing with the two generals, and the Goddess gave her a new name, Cāmuṇḍā.",
      "But there was another one, and he was worse. He was called Raktabīja, which means blood-seed. Wherever a drop of his blood touched the ground, another Raktabīja stood up, as big and strong as he was. The goddesses struck him, and each blow made hundreds more. The whole world was filled with him. The gods lost heart.",
      "There are troubles like that. The harder you hit them, the more of them there are.",
      "The Goddess called to Kālī. Open your mouth wide, she said. When I strike him, drink the blood before it falls.",
      "So Kālī roamed over the field and drank. She drank every drop, and she swallowed those who had already sprung up. Nothing touched the ground. Nothing could begin again. And Raktabīja, who had been endless, was one tired demon, and he fell.",
      "The gods were filled with joy, and the Mothers danced.",
      "Those who love Kālī call her Mā. They ask her to come to the thing in them that keeps on multiplying and to drink it down to the last drop."
    ],
    verse: {
      text: "cāmuṇḍeti tato loke khyātā devi bhaviṣyasi",
      meaning: "And so, Goddess, the world will know you as Cāmuṇḍā.",
      ref: "Devī-māhātmya 7"
    },
    question: "What grows in you each time you fight it?",
    picture: "c144104",
    pictureNote: "Kālī in the same war, against the demon Niśumbha."
  },
  {
    id: "the-gods-sing-narayani",
    book: "purana",
    title: "The song to Nārāyaṇī",
    ref: "Mārkaṇḍeya Purāṇa, Devī-māhātmya 11",
    source: "https://www.wisdomlib.org/hinduism/book/the-markandeya-purana/d/doc117171.html",
    kirtans: [
      "narayani-narayani",
      "aadi-parashakti-maa"
    ],
    teaser: "The battle is over. The gods do what people have always done afterwards. They sing.",
    opening: "The words of this kirtan are very old. The gods sang them first.",
    body: [
      "The last demon had fallen. The sky was clear again, the rivers ran where they should and the gods stood before the Goddess with bright faces. They began to sing.",
      "You are the earth that holds us, they sang. You are the water. You live in the heart of every person as understanding. You are the minutes and the moments. You are Lakṣmī, you are modesty, you are faith.",
      "They sang about her with the swan and with the peacock, with the trident, with the thunderbolt. They sang about her terrible face and garland of heads, and about her gentle face with its three eyes. And after each verse came the same words, like a hand returning to a drum. Nārāyaṇi, namo ’stu te. Nārāyaṇī, may there be homage to you.",
      "It is a call and a response. You can hear it on the page.",
      "In the middle of the hymn there is a line about what happens to people who go to her. No harm comes to those who have taken shelter with you, they sang. And those who have taken shelter with you become a shelter for others.",
      "The Goddess was pleased. Choose something, she said, for the good of the world.",
      "They might have asked for anything. They asked that she would do again what she had just done, whenever it was needed. And she promised. Each time trouble rises, she said, I will come down."
    ],
    verse: {
      text: "śaraṇye tryambake gauri nārāyaṇi namo ’stu te",
      meaning: "Giver of shelter, three-eyed one, shining one, Nārāyaṇī, may there be homage to you.",
      ref: "from the refrain, Devī-māhātmya 11"
    },
    question: "Who has been a shelter to you, and for whom could you be one?",
    picture: "kri11",
    pictureNote: "Nārāyaṇī is also a name of Lakṣmī, seen here with Viṣṇu."
  },
  {
    id: "vitthala-waits-on-a-brick",
    book: "purana",
    title: "Viṭṭhala waits on a brick",
    ref: "The Pāṇḍuraṅga-māhātmya tradition of Paṇḍharpūr",
    source: "https://en.wikipedia.org/wiki/Pundalik",
    kirtans: [
      "namah-sri-vitthala"
    ],
    teaser: "God is at the door. Puṇḍalīka is busy looking after his parents.",
    opening: "If you go to Paṇḍharpūr, you will see him standing with his hands on his hips. He is waiting for someone.",
    body: [
      "In Paṇḍharpūr, by the river that bends like the moon, they tell this story.",
      "Puṇḍalīka had not been a good son. He thought only about his young wife, and his old mother and father were left to manage as they could. Then he met a sage called Kukkuṭa, and something in him turned. He went home. From that day he looked after his parents with his own hands, and it became the whole of his prayer.",
      "Word of this reached Kṛṣṇa. He came to see. He stood at the door of the small house, with all the light of heaven on him, and he called.",
      "Puṇḍalīka was in the middle of something for his mother and father. He looked over his shoulder and saw who it was. He did not leave them.",
      "He took a brick and threw it out through the door. Stand on that, he said, so that your feet stay dry. I will come when they are comfortable.",
      "And God stood on the brick. He put his hands on his hips and he waited.",
      "When Puṇḍalīka came out at last, Kṛṣṇa was not angry. He was delighted. Ask me for something, he said. And Puṇḍalīka said, stay. Stay just as you are, for everyone who will ever come here.",
      "So he stayed. For centuries people have walked to him for days and weeks, singing all the way, farmers and saints together. They call him Viṭṭhala. They call him mother. And when they arrive he is where he always is, on the brick, waiting for them."
    ],
    verse: {
      text: "śrī viṭṭhala",
      meaning: "Beloved Viṭṭhala.",
      ref: "The words of the kirtan"
    },
    question: "Whose care is your prayer at the moment?",
    picture: "kri01",
    pictureNote: "No historical painting of Viṭṭhala with a clear licence was found. This is Śrī Nāthjī, another beloved standing form of Kṛṣṇa.",
    sourceNote: "This story lives in the local māhātmyas of Paṇḍharpūr, some of them counted as parts of the Padma and Skanda Purāṇas, and in the songs of the Vārkarī saints. They tell it in different ways. This version follows the Padma Purāṇa branch and the poet Śrīdhara."
  }
];
