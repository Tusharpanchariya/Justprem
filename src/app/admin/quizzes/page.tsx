"use client";
import { useState } from "react";
import { AdminPage, ADMIN_BUTTON, ADMIN_LIGHT, ADMIN_CARD, ADMIN_FIELD } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
import { lessons } from "@/lib/academy/path";
type Q = {
  id: string;
  question_type: string;
  prompt: string;
  options: string[];
  correct_options: number[];
  explanation: string;
  source_text: string;
  lesson_id: string | null;
};
type Quiz = {
  id: string;
  module: string;
  lesson: string | null;
  title: string;
  story: string;
  required: boolean;
  isDraft: boolean;
  questions: Q[];
};
function Editor({ quiz, state }: { quiz: Quiz; state: ReturnType<typeof useAdminData<{ quizzes: Quiz[] }>> }) {
  const [list, set] = useState(quiz.questions),
    [text, setText] = useState({ title: quiz.title, story: quiz.story, required: quiz.required }),
    [preview, toggle] = useState(false);
  const lesson = lessons.find((l) => l.id === quiz.lesson);
  function change(i: number, patch: Partial<Q>) {
    set(list.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  }
  return (
    <details className={ADMIN_CARD}>
      <summary className="cursor-pointer">
        {lesson?.label ?? lessons.find((l) => l.moduleId === quiz.module)?.module} · {quiz.title}
        {quiz.isDraft && " (draft, not published)"}
      </summary>
      {lesson && preview && (
        <section className={ADMIN_CARD + " space-y-3"}>
          <h3>{text.title}</h3>
          <p className="whitespace-pre-line">{text.story}</p>
        </section>
      )}
      {lesson && !preview && (
        <section className={ADMIN_CARD + " space-y-3"}>
          <label className="block">
            Story title
            <input className={ADMIN_FIELD} value={text.title} onChange={(e) => setText({ ...text, title: e.target.value })} />
          </label>
          <label className="block">
            Story. Leave an empty line between paragraphs. Start the last line with “— ” to say where the story is from.
            <textarea
              className={ADMIN_FIELD}
              rows={12}
              value={text.story}
              onChange={(e) => setText({ ...text, story: e.target.value })}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={text.required}
              onChange={(e) => setText({ ...text, required: e.target.checked })}
            />
            The next lesson opens only after these questions
          </label>
        </section>
      )}
      {list.map((q, i) => (
        <section key={q.id} className={ADMIN_CARD + " space-y-2"}>
          {preview ? (
            <>
              <h3>{q.prompt}</h3>
              {q.options.map((o, j) => (
                <p key={j}>
                  {q.correct_options.includes(j) ? "✓ " : ""}
                  {o}
                </p>
              ))}
              <p>
                {q.explanation} {q.source_text}
              </p>
            </>
          ) : (
            <>
              <label>
                Question {i + 1}
                <textarea
                  className={ADMIN_FIELD}
                  value={q.prompt}
                  onChange={(e) => change(i, { prompt: e.target.value })}
                />
              </label>
              {q.options.map((o, j) => (
                <div key={j} className="flex gap-2">
                  <input
                    type="checkbox"
                    aria-label="Correct answer"
                    checked={q.correct_options.includes(j)}
                    onChange={(e) => {
                      const correct_options = e.target.checked
                        ? [...q.correct_options, j]
                        : q.correct_options.filter((n) => n !== j);
                      change(i, {
                        correct_options,
                        question_type: correct_options.length > 1 ? "multiple_select" : "multiple_choice",
                      });
                    }}
                  />
                  <input
                    className={ADMIN_FIELD}
                    aria-label={"Answer " + (j + 1)}
                    value={o}
                    onChange={(e) => change(i, { options: q.options.map((s, k) => (j === k ? e.target.value : s)) })}
                  />
                </div>
              ))}
              <button
                className={ADMIN_LIGHT}
                disabled={q.options.length >= 5}
                onClick={() =>
                  change(i, {
                    options: [...q.options, ""],
                    question_type: q.correct_options.length > 1 ? "multiple_select" : "multiple_choice",
                  })
                }
              >
                Add answer
              </button>
              <button
                className={ADMIN_LIGHT}
                disabled={q.options.length <= 2}
                onClick={() =>
                  change(i, {
                    options: q.options.slice(0, -1),
                    correct_options: q.correct_options.filter((n) => n < q.options.length - 1),
                  })
                }
              >
                Remove last answer
              </button>
              <label>
                Explanation
                <textarea
                  className={ADMIN_FIELD}
                  value={q.explanation ?? ""}
                  onChange={(e) => change(i, { explanation: e.target.value })}
                />
              </label>
              <label>
                Source
                <input
                  className={ADMIN_FIELD}
                  value={q.source_text ?? ""}
                  onChange={(e) => change(i, { source_text: e.target.value })}
                />
              </label>
              <select
                className={ADMIN_FIELD}
                aria-label="Lesson"
                value={q.lesson_id ?? ""}
                onChange={(e) => change(i, { lesson_id: e.target.value || null })}
              >
                <option value="">No lesson</option>
                {lessons
                  .filter((l) => l.moduleId === quiz.module)
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
              </select>
              <button
                className={ADMIN_LIGHT}
                disabled={!i}
                onClick={() => {
                  const next = list.slice();
                  next.splice(i, 1);
                  next.splice(i - 1, 0, q);
                  set(next);
                }}
              >
                Move up
              </button>
              <button className={ADMIN_LIGHT} onClick={() => set(list.filter((n) => n !== q))}>
                Delete
              </button>
            </>
          )}
        </section>
      ))}
      <button
        className={ADMIN_LIGHT}
        onClick={() =>
          set([
            ...list,
            {
              id: crypto.randomUUID(),
              prompt: "",
              question_type: "multiple_choice",
              options: ["", ""],
              correct_options: [],
              explanation: "",
              source_text: "",
              lesson_id: null,
            },
          ])
        }
      >
        Add question
      </button>
      <button className={ADMIN_LIGHT} onClick={() => toggle(!preview)}>
        {preview ? "Edit" : "Preview"}
      </button>
      {[false, true].map((publish) => (
        <button
          className={ADMIN_BUTTON}
          key={String(publish)}
          disabled={state.busy}
          onClick={() => state.send({ id: quiz.id, questions: list, publish, ...text })}
        >
          {publish ? "Publish" : "Save draft"}
        </button>
      ))}
    </details>
  );
}
export default function Page() {
  const state = useAdminData<{ quizzes: Quiz[] }>("/api/admin/quizzes");
  return (
    <AdminPage title="Quizzes" state={state}>
      {state.data?.quizzes.map((q) => (
        <Editor key={q.id} quiz={q} state={state} />
      ))}
    </AdminPage>
  );
}
