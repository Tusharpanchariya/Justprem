-- The short story and quiz after each video of Modules 2 to 5.
-- Written by scripts/lesson-quizzes-to-sql.mjs; do not edit by hand.
-- Only adds rows to quizzes and quiz_questions. No table, access rule or existing row changes.
-- Safe to run again: a quiz that is already there keeps the team's own questions from /admin/quizzes.
begin;

with added as (
  insert into public.quizzes (id, course_id, module_id, lesson_id, scope, title, description, passing_score, allow_retake, is_required, is_published)
  values
  ('quiz-lesson-2-1', 'recorded-bhakti-foundation', 'module-2', '2.1', 'lesson', 'Krishna at Vidura’s door', 'Krishna came to Hastinapura to ask for peace before the great war. Prince Duryodhana prepared a royal feast for him. Krishna did not eat it. He said: “You have not moved me to love, and I am not in need.”

Then he went to the home of Vidura, who loved him. There he ate and rested. The palace had offered him everything except love.

The harmonium also came from far away. It found its home in kirtan, where people welcomed it with love.

— Mahabharata, Udyoga Parva', 1, true, true, true),
  ('quiz-lesson-2-2', 'recorded-bhakti-foundation', 'module-2', '2.2', 'lesson', 'Where does God live?', 'The sage Narada travelled through all the worlds with his veena, always singing. One day he asked Vishnu: “Where can I find you?”

Vishnu answered: “I do not live in heaven, or in the hearts of yogis. Where my devotees sing, there I stay, Narada.”

This is why we sing. The harmonium holds the note, and the heart does the rest.

— Padma Purana, Uttara Khanda, chapter 92 (Karttika Mahatmya)', 1, true, true, true),
  ('quiz-lesson-2-3', 'recorded-bhakti-foundation', 'module-2', '2.3', 'lesson', 'The secret of the flute', 'The gopis of Vrindavan looked at Krishna’s flute and wondered: “What good did this bamboo do, that it may rest on his lips all day?”

Those who love this story give an answer: the flute is empty inside. It keeps nothing for itself, so Krishna’s breath can become music in it.

Inside your harmonium there is also only air, moving over the reeds. When we become a little empty, something beautiful can sing through us.

— Srimad Bhagavatam, Book 10, chapter 21. The answer comes from later teachers, such as Swami Rama Tirtha', 1, true, true, true),
  ('quiz-lesson-2-4', 'recorded-bhakti-foundation', 'module-2', '2.4', 'lesson', 'A quiet seat between two armies', 'Two great armies stood ready. Between them, in one chariot, sat Arjuna with a shaking heart, and Krishna, completely calm.

There Krishna taught him how to come back to himself: find a steady seat, not too high and not too low. Keep body, neck and head upright. Let the mind become quiet.

The noise around Arjuna did not stop. But a steady seat gave him a place to begin. Your seat at the harmonium can be such a place.

— Bhagavad Gita, chapters 1 and 6, verses 11 to 14', 1, true, true, true),
  ('quiz-lesson-2-5', 'recorded-bhakti-foundation', 'module-2', '2.5', 'lesson', 'The mind is like the wind', '“Krishna,” said Arjuna, “my mind is restless and strong. Holding it feels as hard as holding the wind.”

Krishna did not blame him. He agreed: “Yes, it is hard. But with practice, and by letting go, it can be done.”

Now feel the bellows in your hand. That is also wind. If you push it, it jumps. If you move it gently, again and again, it becomes a long, steady sound.

— Bhagavad Gita, chapter 6, verses 34 and 35', 1, true, true, true),
  ('quiz-lesson-2-6', 'recorded-bhakti-foundation', 'module-2', '2.6', 'lesson', 'The eye of the bird', 'The teacher Drona had a bird made, set it on a tree and called his students one by one. “What do you see?” he asked.

“The tree, the bird, my brothers and you,” said one after another. Drona sent them back to their place.

Then came Arjuna. “I see the bird.” “Tell me more.” “I see only its head.” Drona was full of joy. “Now let the arrow go.”

The keyboard has many keys. You need only one at a time.

— Mahabharata, Adi Parva', 1, true, true, true),
  ('quiz-lesson-2-7', 'recorded-bhakti-foundation', 'module-2', '2.7', 'lesson', 'Arjuna chooses', 'Before the war, Arjuna and Duryodhana both came to Krishna for help. Krishna said: “One of you can have my whole army. The other can have me, alone, and I will not fight.”

Arjuna could choose first. He chose Krishna. Duryodhana was happy too, because he got the army.

Later Krishna held the reins of Arjuna’s chariot, and that changed everything. Arjuna did not choose what looked big. He had long wished to have Krishna beside him.

— Mahabharata, Udyoga Parva', 1, true, true, true),
  ('quiz-lesson-3-1', 'recorded-bhakti-foundation', 'module-3', '3.1', 'lesson', '“I am the sound”', 'Where can we find God on an ordinary day? Krishna told Arjuna, and he named simple things that are near to us.

“I am the taste in water. I am the light of the moon and the sun. I am Om, and I am the sound in space.” Later Arjuna asked: “How can I always think of you?” And Krishna gave him many more.

So when you hum a soft Om to warm your voice, it is more than an exercise. You are already close.

— Bhagavad Gita, chapter 7, verse 8, and chapter 10, verse 17', 1, true, true, true),
  ('quiz-lesson-3-2', 'recorded-bhakti-foundation', 'module-3', '3.2', 'lesson', 'Sudama’s handful of rice', 'Sudama and Krishna were friends as boys. Krishna became a king. Sudama stayed so poor that he had only a little flattened rice to bring as a gift.

At the palace he felt ashamed and hid it. But Krishna stood up at once, held him close and washed his feet. Then he found the rice and ate a handful with joy, like a treasure.

Sudama asked for nothing and went home. There he found that everything he needed had been given. True friends stay close. Sa and Pa are like that: one is home, the other is its closest friend.

— Srimad Bhagavatam, Book 10, chapters 80 and 81', 1, true, true, true),
  ('quiz-lesson-3-3', 'recorded-bhakti-foundation', 'module-3', '3.3', 'lesson', 'The little squirrel', 'Rama’s friends were building a bridge across the ocean, to bring Sita home. The strong ones carried rocks and trees.

A little squirrel rolled in the sand, ran to the bridge and shook off a few grains. Again and again. Some laughed. Rama did not. He took the squirrel in his hand and stroked its back with love. People say its stripes are the marks of his fingers.

Sa, Re, Ga, Ma. Each note is only a grain of sand. With them you build the bridge.

— A folk story told all over India, also in the Telugu Ranganatha Ramayana', 1, true, true, true),
  ('quiz-lesson-4-1', 'recorded-bhakti-foundation', 'module-4', '4.1', 'lesson', 'Hanuman remembers', 'The ocean lay before them, and Sita was on the other side. No one could jump so far. Hanuman sat apart, silent.

Old Jambavan went to him: “Why are you so quiet? You are the son of the wind. Stand up and cross the ocean!”

As he listened, Hanuman felt his strength again. He grew and grew, thought of Rama, and leapt.

Your first scales may feel like an ocean too. The strength is already in you. It only wants to be reminded, one step at a time.

— Ramayana, end of the Kishkindha Kanda. That Hanuman had forgotten his strength comes from another telling', 1, true, true, true),
  ('quiz-lesson-4-2', 'recorded-bhakti-foundation', 'module-4', '4.2', 'lesson', 'Kunti’s strange prayer', 'The war was over. Krishna was ready to go home. Kunti, the mother of the Pandavas, had lived through fire, exile and loss. Now she could ask him for anything.

She said: “Let those hard days come again and again. Because in them we saw you.”

She did not love the pain. She loved how near he was in it.

The minor scale has this colour. It is not only sad. It is the place where the heart becomes soft.

— Srimad Bhagavatam, Book 1, chapter 8, verse 25', 1, true, true, true),
  ('quiz-lesson-4-3', 'recorded-bhakti-foundation', 'module-4', '4.3', 'lesson', 'Three on the forest path', 'Rama had to leave his kingdom for fourteen years. He wanted to go alone. But Sita said: “Without you, even heaven would not please me.” And his brother Lakshmana took his bow and came too.

So they walked through the forest: Rama in front, Sita in the middle, Lakshmana behind, watching over them. They had lost a palace. They had not lost each other.

A chord is also three who walk together. The middle note is the one that decides its feeling.

— Ramayana, Ayodhya Kanda and Aranya Kanda', 1, true, true, true),
  ('quiz-lesson-4-4', 'recorded-bhakti-foundation', 'module-4', '4.4', 'lesson', 'The dog at heaven’s gate', 'At the end of his life, King Yudhishthira climbed the high mountains. On the way he lost his brothers and Draupadi. Only a dog still walked with him.

Then Indra came with a shining chariot: “Come to heaven. But leave the dog.” Yudhishthira answered: “He is devoted to me. I will not leave him, not even for heaven.”

In that moment the dog showed his true form. He was Dharma, Yudhishthira’s own father, and he was pleased with his son.

A family holds together. In music, chords have families too, and a song feels at home in them.

— Mahabharata, Mahaprasthanika Parva', 1, true, true, true),
  ('quiz-lesson-5-8', 'recorded-bhakti-foundation', 'module-5', '5.8', 'lesson', 'Ganesha writes the Mahabharata', 'The sage Vyasa had the whole Mahabharata in his heart. He needed someone to write it down, and asked Ganesha.

“Yes,” said Ganesha, “but my pen must never stop.” Vyasa smiled: “Good. But write nothing that you have not understood.” So when Vyasa needed time, he spoke a difficult verse, and Ganesha paused to think.

We sing to Ganesha at the beginning, so that we also start well: not in a hurry, and with understanding.

— Mahabharata, Adi Parva, in many traditional editions', 1, true, true, true),
  ('quiz-lesson-5-9', 'recorded-bhakti-foundation', 'module-5', '5.9', 'lesson', 'Shabari waits for Rama', 'Shabari was an old woman in the forest. Her teachers had told her: “One day Rama will come to you.” So every day she swept the path and picked fruit. Years went by. She kept waiting.

And one day he came. With shaking hands she gave him berries. She had tasted each one first, to give him only the sweet ones. Rama ate them with joy, because he tasted her love.

She had no riches and no great learning. She had his name, every day.

— Ramayana, Aranya Kanda. The daily waiting and the tasted berries come from later tellings', 1, true, true, true),
  ('quiz-lesson-5-10', 'recorded-bhakti-foundation', 'module-5', '5.10', 'lesson', 'Arjuna calls the Mother', 'The morning of the great battle. Arjuna, the best archer of his time, looked at the huge army before him.

Krishna told him: “Before you begin, pray to Durga.” So Arjuna stepped down from his chariot, stood on the earth, folded his hands and sang to the Mother. She came, and gave him her blessing.

Even the strongest one may say “Maa”. Before something big, step down for a moment, and call her.

— Mahabharata, Bhishma Parva, in many traditional editions', 1, true, true, true),
  ('quiz-lesson-5-6', 'recorded-bhakti-foundation', 'module-5', '5.6', 'lesson', '“Please teach me”', 'Krishna and Arjuna had been friends for many years. They had laughed, eaten and travelled together. In all that time Krishna had not taught him the Gita.

Then, between the two armies, Arjuna put down his bow and said: “I am confused. I do not know what is right. I am your student. Please teach me.”

With these words the teaching could begin. The light was beside him all the time. It was waiting for him to ask.

— Bhagavad Gita, chapter 2, verse 7', 1, true, true, true),
  ('quiz-lesson-5-2', 'recorded-bhakti-foundation', 'module-5', '5.2', 'lesson', 'The hunter in the forest', 'Arjuna went to the mountains to pray to Shiva. One day a wild boar ran at him. He shot it, and in the same moment a hunter shot it too. They began to fight about it.

Arjuna lost his arrows, his bow and his strength. Exhausted, he made a small Shiva from clay and laid a garland on it. When he looked up, the garland was on the hunter’s head.

He fell at his feet. The one he had been fighting was the one he had been praying to.

— Mahabharata, Vana Parva', 1, true, true, true),
  ('quiz-lesson-5-7', 'recorded-bhakti-foundation', 'module-5', '5.7', 'lesson', 'Kali and the thousand fears', 'There was a demon called Raktabija. Each time a drop of his blood touched the ground, a new demon stood up, as strong as he was. Soon they filled the battlefield, and the gods were afraid.

Then Kali came. She caught every drop before it reached the earth. No new demon could rise, and the Goddess struck down the last one.

Our fears are like this. We fight one, and ten new ones appear. The Mother looks wild, but she is wild for us. She stops fear where it begins.

— Devi Mahatmya, chapter 8', 1, true, true, true),
  ('quiz-lesson-5-5', 'recorded-bhakti-foundation', 'module-5', '5.5', 'lesson', 'One grain of rice', 'The Pandavas lived in the forest. One day the sage Durvasa came with many students, all hungry. But Draupadi’s pot was already empty, and the sage was known for his anger.

She closed her eyes and called Krishna. He came at once and said: “I am hungry too. Show me the pot.” One small bit of rice and vegetable was left on the rim. He ate it and said: “May this satisfy the Lord of all.” At the river, the sage and his students suddenly felt full.

“Devi Sharanam”, we sing: you are my refuge. When our pot is empty, we can still call.

— Mahabharata, Vana Parva, in many traditional editions', 1, true, true, true),
  ('quiz-lesson-5-1', 'recorded-bhakti-foundation', 'module-5', '5.1', 'lesson', 'The god who waits on a brick', 'Pundalik was caring for his old mother and father. Krishna was so touched by this love that he came to his door.

Pundalik did not stop. He gave Krishna a brick to stand on and said: “Please wait. I am still serving my parents.” Krishna was not angry. He put his hands on his hips, smiled and waited.

In Pandharpur he stands on that brick until today. They call him Vitthala. Loving the people near you is also prayer.

— The legend of the temple of Pandharpur, in Maharashtra, told in several versions', 1, true, true, true),
  ('quiz-lesson-5-3', 'recorded-bhakti-foundation', 'module-5', '5.3', 'lesson', 'What Uddhava learned', 'Krishna had left Vrindavan, and the people there missed him every hour. He sent his wise friend Uddhava to comfort them with knowledge.

Uddhava gave them Krishna’s message: “I am in everyone. You are never apart from me.” The gopis listened. But every river, every hill and every forest path already reminded them of Krishna, because they loved him.

Uddhava had come as a teacher. Now he bowed and prayed: “Let me be a small plant here, so that the dust of their feet may touch me.”

— Srimad Bhagavatam, Book 10, chapters 46 and 47', 1, true, true, true),
  ('quiz-lesson-5-4', 'recorded-bhakti-foundation', 'module-5', '5.4', 'lesson', 'Lakshmi rises from the ocean', 'Gods and demons churned the ocean of milk to find nectar. The first thing that came up was not a treasure. It was poison. Shiva drank it to protect all beings.

They kept on churning. Then wonderful things appeared, one after another. And then Lakshmi rose, shining like lightning, with a lotus in her hand.

Practice is like this. First come tired fingers and doubts. Stay with it, gently. The beauty is already on its way.

— Srimad Bhagavatam, Book 8, chapters 7 and 8', 1, true, true, true),
  ('quiz-lesson-5-11', 'recorded-bhakti-foundation', 'module-5', '5.11', 'lesson', '“Now do as you feel is right”', 'Krishna had told Arjuna everything: about work and love, about fear and the soul. Then he did something beautiful. He gave no order. He said: “Think about it deeply. Then do as you wish.”

And then his last secret: “Keep me in your heart. Come to me. Do not grieve.” Arjuna stood up. “My confusion is gone. I remember.”

This is the last video, and the beginning of your own path. You came to learn the harmonium. Maybe you also remembered something.

— Bhagavad Gita, chapter 18, verses 63 to 66 and 73', 1, true, true, true)
  on conflict (id) do nothing
  returning id
), questions (id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order) as (
  values
  ('20000000-0000-4000-8000-000000002011', 'quiz-lesson-2-1', 'multiple_choice', 'Why did Krishna go to Vidura’s house?', '["The food was richer there","He was welcomed with love","He had lost his way"]'::jsonb, '[1]'::jsonb, 'Love was the real meal.', 1),
  ('20000000-0000-4000-8000-000000002012', 'quiz-lesson-2-1', 'multiple_choice', 'What turns a wooden instrument into an offering?', '["The love of the one who plays","A high price","A perfect performance"]'::jsonb, '[0]'::jsonb, 'Play simply, and play with love.', 2),
  ('20000000-0000-4000-8000-000000002021', 'quiz-lesson-2-2', 'multiple_choice', 'Where does Vishnu say he can be found?', '["Only in heaven","On the highest mountain","Where his devotees sing"]'::jsonb, '[2]'::jsonb, 'Every kirtan is such a place.', 1),
  ('20000000-0000-4000-8000-000000002022', 'quiz-lesson-2-2', 'multiple_choice', 'Why do we sing with the harmonium?', '["To come closer with the heart","To be louder than others","To impress people"]'::jsonb, '[0]'::jsonb, 'The song is a meeting, not a show.', 2),
  ('20000000-0000-4000-8000-000000002031', 'quiz-lesson-2-3', 'multiple_choice', 'Why can the flute make Krishna’s music?', '["It is made of gold","It is empty inside","It is very loud"]'::jsonb, '[1]'::jsonb, 'It leaves room for his breath.', 1),
  ('20000000-0000-4000-8000-000000002032', 'quiz-lesson-2-3', 'multiple_choice', 'What makes the reeds of your harmonium sing?', '["Moving air","Strings","Small hammers"]'::jsonb, '[0]'::jsonb, 'The bellows give the breath, and the reeds sing.', 2),
  ('20000000-0000-4000-8000-000000002041', 'quiz-lesson-2-4', 'multiple_choice', 'What did Krishna teach for a restless mind?', '["To run away","To speak louder","A steady seat and a quiet mind"]'::jsonb, '[2]'::jsonb, 'The body settles first, and the mind follows.', 1),
  ('20000000-0000-4000-8000-000000002042', 'quiz-lesson-2-4', 'multiple_choice', 'How do you sit when you play?', '["Upright and relaxed","With raised shoulders","Bent over the keys"]'::jsonb, '[0]'::jsonb, 'Steady and soft, both together.', 2),
  ('20000000-0000-4000-8000-000000002051', 'quiz-lesson-2-5', 'multiple_choice', 'What did Arjuna compare his mind to?', '["The wind","A stone","A lamp"]'::jsonb, '[0]'::jsonb, 'Krishna understood him well.', 1),
  ('20000000-0000-4000-8000-000000002052', 'quiz-lesson-2-5', 'multiple_choice', 'What makes the bellows, and the mind, steady?', '["Force","Gentle practice, again and again","Waiting for a better day"]'::jsonb, '[1]'::jsonb, 'A little every day is enough.', 2),
  ('20000000-0000-4000-8000-000000002061', 'quiz-lesson-2-6', 'multiple_choice', 'What made Arjuna different?', '["He had the strongest bow","He saw only what mattered","He was the oldest"]'::jsonb, '[1]'::jsonb, 'His whole attention was in one place.', 1),
  ('20000000-0000-4000-8000-000000002062', 'quiz-lesson-2-6', 'multiple_choice', 'How do you find your way on the keyboard?', '["One note at a time, with attention","All keys together","By playing fast"]'::jsonb, '[0]'::jsonb, 'Start with Sa. The next note will come.', 2),
  ('20000000-0000-4000-8000-000000002071', 'quiz-lesson-2-7', 'multiple_choice', 'What did Arjuna choose?', '["The large army","A golden chariot","Krishna himself, without weapons"]'::jsonb, '[2]'::jsonb, 'He had long wished to have Krishna drive his chariot.', 1),
  ('20000000-0000-4000-8000-000000002072', 'quiz-lesson-2-7', 'multiple_choice', 'How do you choose your harmonium?', '["Only the biggest one","The one you love to sit and sing with","The one others admire"]'::jsonb, '[1]'::jsonb, 'Size, weight and sound matter when they help you to sing.', 2),
  ('20000000-0000-4000-8000-000000003011', 'quiz-lesson-3-1', 'multiple_choice', 'Where can Krishna be found, as he tells Arjuna?', '["Only far away","In simple things, like the taste of water and Om","Only in books"]'::jsonb, '[1]'::jsonb, 'He is nearer than we think.', 1),
  ('20000000-0000-4000-8000-000000003012', 'quiz-lesson-3-1', 'multiple_choice', 'How do you sing Om when you warm up?', '["Softly, with a relaxed jaw","As loud as you can","Very fast"]'::jsonb, '[0]'::jsonb, 'Long, easy sounds open the voice.', 2),
  ('20000000-0000-4000-8000-000000003021', 'quiz-lesson-3-2', 'multiple_choice', 'Why was Krishna so happy about the rice?', '["It was rare","He was hungry","It was given with love"]'::jsonb, '[2]'::jsonb, 'A small gift with love is a great gift.', 1),
  ('20000000-0000-4000-8000-000000003022', 'quiz-lesson-3-2', 'multiple_choice', 'Which note is home?', '["Sa","Ma","Ni"]'::jsonb, '[0]'::jsonb, 'Sa is home, and Pa is its closest friend.', 2),
  ('20000000-0000-4000-8000-000000003031', 'quiz-lesson-3-3', 'multiple_choice', 'What did Rama see in the squirrel?', '["Its whole heart in a small work","A funny animal","Someone in the way"]'::jsonb, '[0]'::jsonb, 'Nothing given with the whole heart is small.', 1),
  ('20000000-0000-4000-8000-000000003032', 'quiz-lesson-3-3', 'multiple_choice', 'What is the right order?', '["Sa Ga Re Ma","Sa Re Ga Ma","Re Sa Ma Ga"]'::jsonb, '[1]'::jsonb, 'Step by step: Sa Re Ga Ma Pa Dha Ni Sa.', 2),
  ('20000000-0000-4000-8000-000000004011', 'quiz-lesson-4-1', 'multiple_choice', 'What did Hanuman need?', '["A boat","New arms","Someone to remind him who he is"]'::jsonb, '[2]'::jsonb, 'A good friend reminds us of our strength.', 1),
  ('20000000-0000-4000-8000-000000004012', 'quiz-lesson-4-1', 'multiple_choice', 'How does a major scale begin?', '["Tone, tone, semitone","Semitone, semitone, tone","Any way you like"]'::jsonb, '[0]'::jsonb, 'In C major that is C, D, E, F.', 2),
  ('20000000-0000-4000-8000-000000004021', 'quiz-lesson-4-2', 'multiple_choice', 'Why did Kunti pray like this?', '["She liked to suffer","In hard days she felt Krishna near","She was angry"]'::jsonb, '[1]'::jsonb, 'His nearness was worth more to her than comfort.', 1),
  ('20000000-0000-4000-8000-000000004022', 'quiz-lesson-4-2', 'multiple_choice', 'What gives the minor scale its softer colour?', '["The third note is lower","It is played louder","It has only black keys"]'::jsonb, '[0]'::jsonb, 'One small step down, and the feeling changes.', 2),
  ('20000000-0000-4000-8000-000000004031', 'quiz-lesson-4-3', 'multiple_choice', 'Who walked in the middle?', '["Lakshmana","Sita","Rama"]'::jsonb, '[1]'::jsonb, 'Rama in front, Sita in the middle, Lakshmana behind.', 1),
  ('20000000-0000-4000-8000-000000004032', 'quiz-lesson-4-3', 'multiple_choice', 'How many notes make a simple chord?', '["Two","Seven","Three"]'::jsonb, '[2]'::jsonb, 'The root, the third and the fifth. The third makes it major or minor.', 2),
  ('20000000-0000-4000-8000-000000004041', 'quiz-lesson-4-4', 'multiple_choice', 'Why did Yudhishthira stay outside?', '["He would not leave a faithful friend","He was afraid of heaven","He was tired"]'::jsonb, '[0]'::jsonb, 'His love did not make a difference between great and small.', 1),
  ('20000000-0000-4000-8000-000000004042', 'quiz-lesson-4-4', 'multiple_choice', 'Which chords belong to the family of C major?', '["C, F♯ and B","C, C♯ and D♯","C, F and G"]'::jsonb, '[2]'::jsonb, 'C is I, F is IV and G is V.', 2),
  ('20000000-0000-4000-8000-000000005081', 'quiz-lesson-5-8', 'multiple_choice', 'What did Vyasa ask of Ganesha?', '["To write faster","To understand before he writes","To sing"]'::jsonb, '[1]'::jsonb, 'First understand, then go on.', 1),
  ('20000000-0000-4000-8000-000000005082', 'quiz-lesson-5-8', 'multiple_choice', 'What does “Namo Namah” say when we sing it to Ganesha?', '["I bow again and again","Good night","Go faster"]'::jsonb, '[0]'::jsonb, 'Each time we sing it, we bow.', 2),
  ('20000000-0000-4000-8000-000000005091', 'quiz-lesson-5-9', 'multiple_choice', 'What did Rama taste in the berries?', '["That they were expensive","Nothing special","Shabari’s love"]'::jsonb, '[2]'::jsonb, 'Love made them sweet.', 1),
  ('20000000-0000-4000-8000-000000005092', 'quiz-lesson-5-9', 'multiple_choice', 'What does “Jai” mean in “Shri Ram Jai Ram”?', '["Glory, victory","Wait","Berry"]'::jsonb, '[0]'::jsonb, 'Glory to Rama, sung every day.', 2),
  ('20000000-0000-4000-8000-000000005101', 'quiz-lesson-5-10', 'multiple_choice', 'What did Arjuna do before the battle?', '["He stepped down and prayed to the Mother","He counted his arrows","He went home"]'::jsonb, '[0]'::jsonb, 'Strength began with folded hands.', 1),
  ('20000000-0000-4000-8000-000000005102', 'quiz-lesson-5-10', 'multiple_choice', 'What does “Jagadambe” mean?', '["Lord of the mountain","Mother of the universe","Great battle"]'::jsonb, '[1]'::jsonb, 'She is the Mother of everyone.', 2),
  ('20000000-0000-4000-8000-000000005061', 'quiz-lesson-5-6', 'multiple_choice', 'When did Krishna begin to teach?', '["When Arjuna won","When they first met","When Arjuna asked with an open heart"]'::jsonb, '[2]'::jsonb, 'An open heart makes a student.', 1),
  ('20000000-0000-4000-8000-000000005062', 'quiz-lesson-5-6', 'multiple_choice', 'What does “Guru” mean?', '["A strong fighter","The one who leads from darkness to light","A kind of drum"]'::jsonb, '[1]'::jsonb, 'We bow to this light, also within us.', 2),
  ('20000000-0000-4000-8000-000000005021', 'quiz-lesson-5-2', 'multiple_choice', 'Who was the hunter?', '["Shiva","A thief","Arjuna’s brother"]'::jsonb, '[0]'::jsonb, 'He came in a form that Arjuna did not expect.', 1),
  ('20000000-0000-4000-8000-000000005022', 'quiz-lesson-5-2', 'multiple_choice', 'What can this story tell us on a difficult day?', '["Fight harder","Something holy may be hidden in it","Stop praying"]'::jsonb, '[1]'::jsonb, 'Mahadev, the great god, also comes in disguise.', 2),
  ('20000000-0000-4000-8000-000000005071', 'quiz-lesson-5-7', 'multiple_choice', 'How did Kali end the battle?', '["She ran away","She asked for more soldiers","She caught every drop before it touched the ground"]'::jsonb, '[2]'::jsonb, 'She went to the root.', 1),
  ('20000000-0000-4000-8000-000000005072', 'quiz-lesson-5-7', 'multiple_choice', 'What does “Mata” mean?', '["Mother","Fear","Moon"]'::jsonb, '[0]'::jsonb, 'Om Mata Kali: we call her as our Mother.', 2),
  ('20000000-0000-4000-8000-000000005051', 'quiz-lesson-5-5', 'multiple_choice', 'What did Draupadi do when nothing was left?', '["She hid","She called with her whole heart","She blamed her family"]'::jsonb, '[1]'::jsonb, 'Her call was heard at once.', 1),
  ('20000000-0000-4000-8000-000000005052', 'quiz-lesson-5-5', 'multiple_choice', 'What does “Sharanam” mean?', '["Refuge","Rice","River"]'::jsonb, '[0]'::jsonb, 'Devi Sharanam: Goddess, you are my refuge.', 2),
  ('20000000-0000-4000-8000-000000005011', 'quiz-lesson-5-1', 'multiple_choice', 'Why did Krishna wait?', '["He was lost","Pundalik’s loving care touched him","He was tired"]'::jsonb, '[1]'::jsonb, 'Service with love was already worship.', 1),
  ('20000000-0000-4000-8000-000000005012', 'quiz-lesson-5-1', 'multiple_choice', 'Vitthala is also “Giridhari”. What does it mean?', '["The one who holds the mountain","The one who sleeps","The king of the sea"]'::jsonb, '[0]'::jsonb, 'Krishna lifted Govardhana hill to protect everyone.', 2),
  ('20000000-0000-4000-8000-000000005031', 'quiz-lesson-5-3', 'multiple_choice', 'What did Uddhava learn from the gopis?', '["A new language","How to cook","That love finds God everywhere"]'::jsonb, '[2]'::jsonb, 'Knowledge bowed to love.', 1),
  ('20000000-0000-4000-8000-000000005032', 'quiz-lesson-5-3', 'multiple_choice', '“Govinda” is a name of…', '["Krishna","Shiva","Uddhava"]'::jsonb, '[0]'::jsonb, 'Radhe Govinda: the heart of love, and the one it loves.', 2),
  ('20000000-0000-4000-8000-000000005041', 'quiz-lesson-5-4', 'multiple_choice', 'What came out of the ocean first?', '["Poison","Nectar","A lotus"]'::jsonb, '[0]'::jsonb, 'The hard part came first, and it did not stay.', 1),
  ('20000000-0000-4000-8000-000000005042', 'quiz-lesson-5-4', 'multiple_choice', 'What does the story say about your practice?', '["Stop when it is hard","Stay with it gently","Only talent counts"]'::jsonb, '[1]'::jsonb, 'Siddhi and Buddhi, accomplishment and wisdom, grow with patience.', 2),
  ('20000000-0000-4000-8000-000000005111', 'quiz-lesson-5-11', 'multiple_choice', 'What did Krishna give Arjuna at the end?', '["A strict order","A new bow","Freedom to choose, and love"]'::jsonb, '[2]'::jsonb, 'Love does not force.', 1),
  ('20000000-0000-4000-8000-000000005112', 'quiz-lesson-5-11', 'multiple_choice', 'Why do you sing?', '["To remember, and to love","To be perfect","To be better than others"]'::jsonb, '[0]'::jsonb, 'Carry this with you. Hare Krishna.', 2)
)
select id::uuid as id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order
into temporary table new_lesson_questions
from questions where quiz_id in (select id from added);

insert into public.quiz_questions (id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order)
select id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order from new_lesson_questions
on conflict (id) do nothing;

drop table new_lesson_questions;
commit;

-- To take the quizzes away again (students' answers to them go too):
-- delete from public.quizzes where scope = 'lesson' and id like 'quiz-lesson-%';
