/**
 * The short story and quiz after each video of Modules 2 to 5. Module 1 has none, so students watch it straight through.
 * The first question is about the story, the second one brings it back to the lesson.
 *
 * This file is only the first version. Once the stories are in the database, the team edits them in /admin/quizzes.
 * After a change here, run `node scripts/lesson-quizzes-to-sql.mjs` to refresh the SQL file.
 */
type Question = [prompt: string, options: string[], correct: number, explanation: string];

export const LESSON_QUIZZES: { lessonId: string; moduleId: string; title: string; story: string[]; source: string; questions: Question[] }[] = [
  {
    lessonId: "2.1",
    moduleId: "module-2",
    title: "Krishna at Vidura’s door",
    story: [
      "Krishna came to Hastinapura to ask for peace before the great war. Prince Duryodhana prepared a royal feast for him. Krishna did not eat it. He said: “You have not moved me to love, and I am not in need.”",
      "Then he went to the home of Vidura, who loved him. There he ate and rested. The palace had offered him everything except love.",
      "The harmonium also came from far away. It found its home in kirtan, where people welcomed it with love.",
    ],
    source: "Mahabharata, Udyoga Parva",
    questions: [
      ["Why did Krishna go to Vidura’s house?", ["The food was richer there", "He was welcomed with love", "He had lost his way"], 1, "Love was the real meal."],
      ["What turns a wooden instrument into an offering?", ["The love of the one who plays", "A high price", "A perfect performance"], 0, "Play simply, and play with love."],
    ],
  },
  {
    lessonId: "2.2",
    moduleId: "module-2",
    title: "Where does God live?",
    story: [
      "The sage Narada travelled through all the worlds with his veena, always singing. One day he asked Vishnu: “Where can I find you?”",
      "Vishnu answered: “I do not live in heaven, or in the hearts of yogis. Where my devotees sing, there I stay, Narada.”",
      "This is why we sing. The harmonium holds the note, and the heart does the rest.",
    ],
    source: "Padma Purana, Uttara Khanda, chapter 92 (Karttika Mahatmya)",
    questions: [
      ["Where does Vishnu say he can be found?", ["Only in heaven", "On the highest mountain", "Where his devotees sing"], 2, "Every kirtan is such a place."],
      ["Why do we sing with the harmonium?", ["To come closer with the heart", "To be louder than others", "To impress people"], 0, "The song is a meeting, not a show."],
    ],
  },
  {
    lessonId: "2.3",
    moduleId: "module-2",
    title: "The secret of the flute",
    story: [
      "The gopis of Vrindavan looked at Krishna’s flute and wondered: “What good did this bamboo do, that it may rest on his lips all day?”",
      "Those who love this story give an answer: the flute is empty inside. It keeps nothing for itself, so Krishna’s breath can become music in it.",
      "Inside your harmonium there is also only air, moving over the reeds. When we become a little empty, something beautiful can sing through us.",
    ],
    source: "Srimad Bhagavatam, Book 10, chapter 21. The answer comes from later teachers, such as Swami Rama Tirtha",
    questions: [
      ["Why can the flute make Krishna’s music?", ["It is made of gold", "It is empty inside", "It is very loud"], 1, "It leaves room for his breath."],
      ["What makes the reeds of your harmonium sing?", ["Moving air", "Strings", "Small hammers"], 0, "The bellows give the breath, and the reeds sing."],
    ],
  },
  {
    lessonId: "2.4",
    moduleId: "module-2",
    title: "A quiet seat between two armies",
    story: [
      "Two great armies stood ready. Between them, in one chariot, sat Arjuna with a shaking heart, and Krishna, completely calm.",
      "There Krishna taught him how to come back to himself: find a steady seat, not too high and not too low. Keep body, neck and head upright. Let the mind become quiet.",
      "The noise around Arjuna did not stop. But a steady seat gave him a place to begin. Your seat at the harmonium can be such a place.",
    ],
    source: "Bhagavad Gita, chapters 1 and 6, verses 11 to 14",
    questions: [
      ["What did Krishna teach for a restless mind?", ["To run away", "To speak louder", "A steady seat and a quiet mind"], 2, "The body settles first, and the mind follows."],
      ["How do you sit when you play?", ["Upright and relaxed", "With raised shoulders", "Bent over the keys"], 0, "Steady and soft, both together."],
    ],
  },
  {
    lessonId: "2.5",
    moduleId: "module-2",
    title: "The mind is like the wind",
    story: [
      "“Krishna,” said Arjuna, “my mind is restless and strong. Holding it feels as hard as holding the wind.”",
      "Krishna did not blame him. He agreed: “Yes, it is hard. But with practice, and by letting go, it can be done.”",
      "Now feel the bellows in your hand. That is also wind. If you push it, it jumps. If you move it gently, again and again, it becomes a long, steady sound.",
    ],
    source: "Bhagavad Gita, chapter 6, verses 34 and 35",
    questions: [
      ["What did Arjuna compare his mind to?", ["The wind", "A stone", "A lamp"], 0, "Krishna understood him well."],
      ["What makes the bellows, and the mind, steady?", ["Force", "Gentle practice, again and again", "Waiting for a better day"], 1, "A little every day is enough."],
    ],
  },
  {
    lessonId: "2.6",
    moduleId: "module-2",
    title: "The eye of the bird",
    story: [
      "The teacher Drona had a bird made, set it on a tree and called his students one by one. “What do you see?” he asked.",
      "“The tree, the bird, my brothers and you,” said one after another. Drona sent them back to their place.",
      "Then came Arjuna. “I see the bird.” “Tell me more.” “I see only its head.” Drona was full of joy. “Now let the arrow go.”",
      "The keyboard has many keys. You need only one at a time.",
    ],
    source: "Mahabharata, Adi Parva",
    questions: [
      ["What made Arjuna different?", ["He had the strongest bow", "He saw only what mattered", "He was the oldest"], 1, "His whole attention was in one place."],
      ["How do you find your way on the keyboard?", ["One note at a time, with attention", "All keys together", "By playing fast"], 0, "Start with Sa. The next note will come."],
    ],
  },
  {
    lessonId: "2.7",
    moduleId: "module-2",
    title: "Arjuna chooses",
    story: [
      "Before the war, Arjuna and Duryodhana both came to Krishna for help. Krishna said: “One of you can have my whole army. The other can have me, alone, and I will not fight.”",
      "Arjuna could choose first. He chose Krishna. Duryodhana was happy too, because he got the army.",
      "Later Krishna held the reins of Arjuna’s chariot, and that changed everything. Arjuna did not choose what looked big. He had long wished to have Krishna beside him.",
    ],
    source: "Mahabharata, Udyoga Parva",
    questions: [
      ["What did Arjuna choose?", ["The large army", "A golden chariot", "Krishna himself, without weapons"], 2, "He had long wished to have Krishna drive his chariot."],
      ["How do you choose your harmonium?", ["Only the biggest one", "The one you love to sit and sing with", "The one others admire"], 1, "Size, weight and sound matter when they help you to sing."],
    ],
  },
  {
    lessonId: "3.1",
    moduleId: "module-3",
    title: "“I am the sound”",
    story: [
      "Where can we find God on an ordinary day? Krishna told Arjuna, and he named simple things that are near to us.",
      "“I am the taste in water. I am the light of the moon and the sun. I am Om, and I am the sound in space.” Later Arjuna asked: “How can I always think of you?” And Krishna gave him many more.",
      "So when you hum a soft Om to warm your voice, it is more than an exercise. You are already close.",
    ],
    source: "Bhagavad Gita, chapter 7, verse 8, and chapter 10, verse 17",
    questions: [
      ["Where can Krishna be found, as he tells Arjuna?", ["Only far away", "In simple things, like the taste of water and Om", "Only in books"], 1, "He is nearer than we think."],
      ["How do you sing Om when you warm up?", ["Softly, with a relaxed jaw", "As loud as you can", "Very fast"], 0, "Long, easy sounds open the voice."],
    ],
  },
  {
    lessonId: "3.2",
    moduleId: "module-3",
    title: "Sudama’s handful of rice",
    story: [
      "Sudama and Krishna were friends as boys. Krishna became a king. Sudama stayed so poor that he had only a little flattened rice to bring as a gift.",
      "At the palace he felt ashamed and hid it. But Krishna stood up at once, held him close and washed his feet. Then he found the rice and ate a handful with joy, like a treasure.",
      "Sudama asked for nothing and went home. There he found that everything he needed had been given. True friends stay close. Sa and Pa are like that: one is home, the other is its closest friend.",
    ],
    source: "Srimad Bhagavatam, Book 10, chapters 80 and 81",
    questions: [
      ["Why was Krishna so happy about the rice?", ["It was rare", "He was hungry", "It was given with love"], 2, "A small gift with love is a great gift."],
      ["Which note is home?", ["Sa", "Ma", "Ni"], 0, "Sa is home, and Pa is its closest friend."],
    ],
  },
  {
    lessonId: "3.3",
    moduleId: "module-3",
    title: "The little squirrel",
    story: [
      "Rama’s friends were building a bridge across the ocean, to bring Sita home. The strong ones carried rocks and trees.",
      "A little squirrel rolled in the sand, ran to the bridge and shook off a few grains. Again and again. Some laughed. Rama did not. He took the squirrel in his hand and stroked its back with love. People say its stripes are the marks of his fingers.",
      "Sa, Re, Ga, Ma. Each note is only a grain of sand. With them you build the bridge.",
    ],
    source: "A folk story told all over India, also in the Telugu Ranganatha Ramayana",
    questions: [
      ["What did Rama see in the squirrel?", ["Its whole heart in a small work", "A funny animal", "Someone in the way"], 0, "Nothing given with the whole heart is small."],
      ["What is the right order?", ["Sa Ga Re Ma", "Sa Re Ga Ma", "Re Sa Ma Ga"], 1, "Step by step: Sa Re Ga Ma Pa Dha Ni Sa."],
    ],
  },
  {
    lessonId: "4.1",
    moduleId: "module-4",
    title: "Hanuman remembers",
    story: [
      "The ocean lay before them, and Sita was on the other side. No one could jump so far. Hanuman sat apart, silent.",
      "Old Jambavan went to him: “Why are you so quiet? You are the son of the wind. Stand up and cross the ocean!”",
      "As he listened, Hanuman felt his strength again. He grew and grew, thought of Rama, and leapt.",
      "Your first scales may feel like an ocean too. The strength is already in you. It only wants to be reminded, one step at a time.",
    ],
    source: "Ramayana, end of the Kishkindha Kanda. That Hanuman had forgotten his strength comes from another telling",
    questions: [
      ["What did Hanuman need?", ["A boat", "New arms", "Someone to remind him who he is"], 2, "A good friend reminds us of our strength."],
      ["How does a major scale begin?", ["Tone, tone, semitone", "Semitone, semitone, tone", "Any way you like"], 0, "In C major that is C, D, E, F."],
    ],
  },
  {
    lessonId: "4.2",
    moduleId: "module-4",
    title: "Kunti’s strange prayer",
    story: [
      "The war was over. Krishna was ready to go home. Kunti, the mother of the Pandavas, had lived through fire, exile and loss. Now she could ask him for anything.",
      "She said: “Let those hard days come again and again. Because in them we saw you.”",
      "She did not love the pain. She loved how near he was in it.",
      "The minor scale has this colour. It is not only sad. It is the place where the heart becomes soft.",
    ],
    source: "Srimad Bhagavatam, Book 1, chapter 8, verse 25",
    questions: [
      ["Why did Kunti pray like this?", ["She liked to suffer", "In hard days she felt Krishna near", "She was angry"], 1, "His nearness was worth more to her than comfort."],
      ["What gives the minor scale its softer colour?", ["The third note is lower", "It is played louder", "It has only black keys"], 0, "One small step down, and the feeling changes."],
    ],
  },
  {
    lessonId: "4.3",
    moduleId: "module-4",
    title: "Three on the forest path",
    story: [
      "Rama had to leave his kingdom for fourteen years. He wanted to go alone. But Sita said: “Without you, even heaven would not please me.” And his brother Lakshmana took his bow and came too.",
      "So they walked through the forest: Rama in front, Sita in the middle, Lakshmana behind, watching over them. They had lost a palace. They had not lost each other.",
      "A chord is also three who walk together. The middle note is the one that decides its feeling.",
    ],
    source: "Ramayana, Ayodhya Kanda and Aranya Kanda",
    questions: [
      ["Who walked in the middle?", ["Lakshmana", "Sita", "Rama"], 1, "Rama in front, Sita in the middle, Lakshmana behind."],
      ["How many notes make a simple chord?", ["Two", "Seven", "Three"], 2, "The root, the third and the fifth. The third makes it major or minor."],
    ],
  },
  {
    lessonId: "4.4",
    moduleId: "module-4",
    title: "The dog at heaven’s gate",
    story: [
      "At the end of his life, King Yudhishthira climbed the high mountains. On the way he lost his brothers and Draupadi. Only a dog still walked with him.",
      "Then Indra came with a shining chariot: “Come to heaven. But leave the dog.” Yudhishthira answered: “He is devoted to me. I will not leave him, not even for heaven.”",
      "In that moment the dog showed his true form. He was Dharma, Yudhishthira’s own father, and he was pleased with his son.",
      "A family holds together. In music, chords have families too, and a song feels at home in them.",
    ],
    source: "Mahabharata, Mahaprasthanika Parva",
    questions: [
      ["Why did Yudhishthira stay outside?", ["He would not leave a faithful friend", "He was afraid of heaven", "He was tired"], 0, "His love did not make a difference between great and small."],
      ["Which chords belong to the family of C major?", ["C, F♯ and B", "C, C♯ and D♯", "C, F and G"], 2, "C is I, F is IV and G is V."],
    ],
  },
  {
    lessonId: "5.8",
    moduleId: "module-5",
    title: "Ganesha writes the Mahabharata",
    story: [
      "The sage Vyasa had the whole Mahabharata in his heart. He needed someone to write it down, and asked Ganesha.",
      "“Yes,” said Ganesha, “but my pen must never stop.” Vyasa smiled: “Good. But write nothing that you have not understood.” So when Vyasa needed time, he spoke a difficult verse, and Ganesha paused to think.",
      "We sing to Ganesha at the beginning, so that we also start well: not in a hurry, and with understanding.",
    ],
    source: "Mahabharata, Adi Parva, in many traditional editions",
    questions: [
      ["What did Vyasa ask of Ganesha?", ["To write faster", "To understand before he writes", "To sing"], 1, "First understand, then go on."],
      ["What does “Namo Namah” say when we sing it to Ganesha?", ["I bow again and again", "Good night", "Go faster"], 0, "Each time we sing it, we bow."],
    ],
  },
  {
    lessonId: "5.9",
    moduleId: "module-5",
    title: "Shabari waits for Rama",
    story: [
      "Shabari was an old woman in the forest. Her teachers had told her: “One day Rama will come to you.” So every day she swept the path and picked fruit. Years went by. She kept waiting.",
      "And one day he came. With shaking hands she gave him berries. She had tasted each one first, to give him only the sweet ones. Rama ate them with joy, because he tasted her love.",
      "She had no riches and no great learning. She had his name, every day.",
    ],
    source: "Ramayana, Aranya Kanda. The daily waiting and the tasted berries come from later tellings",
    questions: [
      ["What did Rama taste in the berries?", ["That they were expensive", "Nothing special", "Shabari’s love"], 2, "Love made them sweet."],
      ["What does “Jai” mean in “Shri Ram Jai Ram”?", ["Glory, victory", "Wait", "Berry"], 0, "Glory to Rama, sung every day."],
    ],
  },
  {
    lessonId: "5.10",
    moduleId: "module-5",
    title: "Arjuna calls the Mother",
    story: [
      "The morning of the great battle. Arjuna, the best archer of his time, looked at the huge army before him.",
      "Krishna told him: “Before you begin, pray to Durga.” So Arjuna stepped down from his chariot, stood on the earth, folded his hands and sang to the Mother. She came, and gave him her blessing.",
      "Even the strongest one may say “Maa”. Before something big, step down for a moment, and call her.",
    ],
    source: "Mahabharata, Bhishma Parva, in many traditional editions",
    questions: [
      ["What did Arjuna do before the battle?", ["He stepped down and prayed to the Mother", "He counted his arrows", "He went home"], 0, "Strength began with folded hands."],
      ["What does “Jagadambe” mean?", ["Lord of the mountain", "Mother of the universe", "Great battle"], 1, "She is the Mother of everyone."],
    ],
  },
  {
    lessonId: "5.6",
    moduleId: "module-5",
    title: "“Please teach me”",
    story: [
      "Krishna and Arjuna had been friends for many years. They had laughed, eaten and travelled together. In all that time Krishna had not taught him the Gita.",
      "Then, between the two armies, Arjuna put down his bow and said: “I am confused. I do not know what is right. I am your student. Please teach me.”",
      "With these words the teaching could begin. The light was beside him all the time. It was waiting for him to ask.",
    ],
    source: "Bhagavad Gita, chapter 2, verse 7",
    questions: [
      ["When did Krishna begin to teach?", ["When Arjuna won", "When they first met", "When Arjuna asked with an open heart"], 2, "An open heart makes a student."],
      ["What does “Guru” mean?", ["A strong fighter", "The one who leads from darkness to light", "A kind of drum"], 1, "We bow to this light, also within us."],
    ],
  },
  {
    lessonId: "5.2",
    moduleId: "module-5",
    title: "The hunter in the forest",
    story: [
      "Arjuna went to the mountains to pray to Shiva. One day a wild boar ran at him. He shot it, and in the same moment a hunter shot it too. They began to fight about it.",
      "Arjuna lost his arrows, his bow and his strength. Exhausted, he made a small Shiva from clay and laid a garland on it. When he looked up, the garland was on the hunter’s head.",
      "He fell at his feet. The one he had been fighting was the one he had been praying to.",
    ],
    source: "Mahabharata, Vana Parva",
    questions: [
      ["Who was the hunter?", ["Shiva", "A thief", "Arjuna’s brother"], 0, "He came in a form that Arjuna did not expect."],
      ["What can this story tell us on a difficult day?", ["Fight harder", "Something holy may be hidden in it", "Stop praying"], 1, "Mahadev, the great god, also comes in disguise."],
    ],
  },
  {
    lessonId: "5.7",
    moduleId: "module-5",
    title: "Kali and the thousand fears",
    story: [
      "There was a demon called Raktabija. Each time a drop of his blood touched the ground, a new demon stood up, as strong as he was. Soon they filled the battlefield, and the gods were afraid.",
      "Then Kali came. She caught every drop before it reached the earth. No new demon could rise, and the Goddess struck down the last one.",
      "Our fears are like this. We fight one, and ten new ones appear. The Mother looks wild, but she is wild for us. She stops fear where it begins.",
    ],
    source: "Devi Mahatmya, chapter 8",
    questions: [
      ["How did Kali end the battle?", ["She ran away", "She asked for more soldiers", "She caught every drop before it touched the ground"], 2, "She went to the root."],
      ["What does “Mata” mean?", ["Mother", "Fear", "Moon"], 0, "Om Mata Kali: we call her as our Mother."],
    ],
  },
  {
    lessonId: "5.5",
    moduleId: "module-5",
    title: "One grain of rice",
    story: [
      "The Pandavas lived in the forest. One day the sage Durvasa came with many students, all hungry. But Draupadi’s pot was already empty, and the sage was known for his anger.",
      "She closed her eyes and called Krishna. He came at once and said: “I am hungry too. Show me the pot.” One small bit of rice and vegetable was left on the rim. He ate it and said: “May this satisfy the Lord of all.” At the river, the sage and his students suddenly felt full.",
      "“Devi Sharanam”, we sing: you are my refuge. When our pot is empty, we can still call.",
    ],
    source: "Mahabharata, Vana Parva, in many traditional editions",
    questions: [
      ["What did Draupadi do when nothing was left?", ["She hid", "She called with her whole heart", "She blamed her family"], 1, "Her call was heard at once."],
      ["What does “Sharanam” mean?", ["Refuge", "Rice", "River"], 0, "Devi Sharanam: Goddess, you are my refuge."],
    ],
  },
  {
    lessonId: "5.1",
    moduleId: "module-5",
    title: "The god who waits on a brick",
    story: [
      "Pundalik was caring for his old mother and father. Krishna was so touched by this love that he came to his door.",
      "Pundalik did not stop. He gave Krishna a brick to stand on and said: “Please wait. I am still serving my parents.” Krishna was not angry. He put his hands on his hips, smiled and waited.",
      "In Pandharpur he stands on that brick until today. They call him Vitthala. Loving the people near you is also prayer.",
    ],
    source: "The legend of the temple of Pandharpur, in Maharashtra, told in several versions",
    questions: [
      ["Why did Krishna wait?", ["He was lost", "Pundalik’s loving care touched him", "He was tired"], 1, "Service with love was already worship."],
      ["Vitthala is also “Giridhari”. What does it mean?", ["The one who holds the mountain", "The one who sleeps", "The king of the sea"], 0, "Krishna lifted Govardhana hill to protect everyone."],
    ],
  },
  {
    lessonId: "5.3",
    moduleId: "module-5",
    title: "What Uddhava learned",
    story: [
      "Krishna had left Vrindavan, and the people there missed him every hour. He sent his wise friend Uddhava to comfort them with knowledge.",
      "Uddhava gave them Krishna’s message: “I am in everyone. You are never apart from me.” The gopis listened. But every river, every hill and every forest path already reminded them of Krishna, because they loved him.",
      "Uddhava had come as a teacher. Now he bowed and prayed: “Let me be a small plant here, so that the dust of their feet may touch me.”",
    ],
    source: "Srimad Bhagavatam, Book 10, chapters 46 and 47",
    questions: [
      ["What did Uddhava learn from the gopis?", ["A new language", "How to cook", "That love finds God everywhere"], 2, "Knowledge bowed to love."],
      ["“Govinda” is a name of…", ["Krishna", "Shiva", "Uddhava"], 0, "Radhe Govinda: the heart of love, and the one it loves."],
    ],
  },
  {
    lessonId: "5.4",
    moduleId: "module-5",
    title: "Lakshmi rises from the ocean",
    story: [
      "Gods and demons churned the ocean of milk to find nectar. The first thing that came up was not a treasure. It was poison. Shiva drank it to protect all beings.",
      "They kept on churning. Then wonderful things appeared, one after another. And then Lakshmi rose, shining like lightning, with a lotus in her hand.",
      "Practice is like this. First come tired fingers and doubts. Stay with it, gently. The beauty is already on its way.",
    ],
    source: "Srimad Bhagavatam, Book 8, chapters 7 and 8",
    questions: [
      ["What came out of the ocean first?", ["Poison", "Nectar", "A lotus"], 0, "The hard part came first, and it did not stay."],
      ["What does the story say about your practice?", ["Stop when it is hard", "Stay with it gently", "Only talent counts"], 1, "Siddhi and Buddhi, accomplishment and wisdom, grow with patience."],
    ],
  },
  {
    lessonId: "5.11",
    moduleId: "module-5",
    title: "“Now do as you feel is right”",
    story: [
      "Krishna had told Arjuna everything: about work and love, about fear and the soul. Then he did something beautiful. He gave no order. He said: “Think about it deeply. Then do as you wish.”",
      "And then his last secret: “Keep me in your heart. Come to me. Do not grieve.” Arjuna stood up. “My confusion is gone. I remember.”",
      "This is the last video, and the beginning of your own path. You came to learn the harmonium. Maybe you also remembered something.",
    ],
    source: "Bhagavad Gita, chapter 18, verses 63 to 66 and 73",
    questions: [
      ["What did Krishna give Arjuna at the end?", ["A strict order", "A new bow", "Freedom to choose, and love"], 2, "Love does not force."],
      ["Why do you sing?", ["To remember, and to love", "To be perfect", "To be better than others"], 0, "Carry this with you. Hare Krishna."],
    ],
  },
];

/** One text for the database: paragraphs with an empty line between them, and the source last, after a dash. */
export const storyText = (quiz: { story: string[]; source: string }) => [...quiz.story, `— ${quiz.source}`].join("\n\n");

export const lessonQuizId = (lessonId: string) => `quiz-lesson-${lessonId.replace(".", "-")}`;

/** Fixed ids, so running the SQL file again never adds a question twice. */
export const lessonQuestionId = (lessonId: string, index: number) => {
  const [module, lesson] = lessonId.split(".");
  return `20000000-0000-4000-8000-00000000${module}${lesson.padStart(2, "0")}${index + 1}`;
};
