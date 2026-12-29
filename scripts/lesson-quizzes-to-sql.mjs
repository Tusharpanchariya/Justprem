// Writes supabase_lesson_quizzes.sql from src/data/lessonQuizzes.ts.
// Run from the project folder with Node 22.18 or newer: node scripts/lesson-quizzes-to-sql.mjs
import { writeFileSync } from "node:fs";
import { LESSON_QUIZZES, lessonQuestionId, lessonQuizId, storyText } from "../src/data/lessonQuizzes.ts";

const text = (value) => `'${value.replaceAll("'", "''")}'`;
const course = "'recorded-bhakti-foundation'";

const quizzes = LESSON_QUIZZES.map(
  (quiz) => `(${text(lessonQuizId(quiz.lessonId))}, ${course}, ${text(quiz.moduleId)}, ${text(quiz.lessonId)}, 'lesson', ${text(quiz.title)}, ${text(storyText(quiz))}, 1, true, true, true)`,
);
const questions = LESSON_QUIZZES.flatMap((quiz) =>
  quiz.questions.map(
    ([prompt, options, correct, explanation], index) =>
      `(${text(lessonQuestionId(quiz.lessonId, index))}, ${text(lessonQuizId(quiz.lessonId))}, 'multiple_choice', ${text(prompt)}, ${text(JSON.stringify(options))}::jsonb, '[${correct}]'::jsonb, ${text(explanation)}, ${index + 1})`,
  ),
);

writeFileSync(
  "supabase_lesson_quizzes.sql",
  `-- The short story and quiz after each video of Modules 2 to 5.
-- Written by scripts/lesson-quizzes-to-sql.mjs; do not edit by hand.
-- Only adds rows to quizzes and quiz_questions. No table, access rule or existing row changes.
-- Safe to run again: a quiz that is already there keeps the team's own questions from /admin/quizzes.
begin;

with added as (
  insert into public.quizzes (id, course_id, module_id, lesson_id, scope, title, description, passing_score, allow_retake, is_required, is_published)
  values
  ${quizzes.join(",\n  ")}
  on conflict (id) do nothing
  returning id
), questions (id, quiz_id, question_type, prompt, options, correct_options, explanation, sort_order) as (
  values
  ${questions.join(",\n  ")}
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
`,
);
console.log(`${quizzes.length} quizzes, ${questions.length} questions`);
