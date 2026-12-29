"use client";

import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, HelpCircle } from "lucide-react";
import { PortalBanner, PortalButton, PortalLoadingSkeleton, PortalSurface } from "@/components/student/PortalUI";
import { studentApiFetch } from "@/lib/student/clientDataCache";

type Question = { id: string; question_type: string; prompt: string; options: string[] };
type Feedback = { questionId: string; isCorrect: boolean; correctOptions: number[]; explanation: string };

/** The short story and quiz between two lessons. Any score opens the next lesson; the right answers are shown afterwards. */
export function LessonQuiz({ quizId, onAnswered, onNext }: { quizId: string; onAnswered: () => void; onNext?: () => void }) {
  const [quiz, setQuiz] = useState<{ title: string; description: string; questions: Question[] } | null>(null);
  const questions = quiz?.questions;
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [feedback, setFeedback] = useState<Feedback[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const address = `/api/student/quizzes/${encodeURIComponent(quizId)}`;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await studentApiFetch(address, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { quiz: NonNullable<typeof quiz> };
        setQuiz(data.quiz);
        setError("");
      } catch {
        if (!controller.signal.aborted) setError("The story could not be loaded.");
      }
    })();
    return () => controller.abort();
  }, [address, attempt]);

  const choose = (question: Question, option: number) =>
    setAnswers((known) => {
      const chosen = known[question.id] ?? [];
      if (question.question_type !== "multiple_select") return { ...known, [question.id]: [option] };
      return { ...known, [question.id]: chosen.includes(option) ? chosen.filter((item) => item !== option) : [...chosen, option] };
    });

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await studentApiFetch(address, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await response.json()) as { feedback?: Feedback[]; error?: string };
      if (!response.ok || !data.feedback) return setError(data.error || "Your answers could not be saved. Please try again.");
      setFeedback(data.feedback);
      onAnswered();
    } catch {
      setError("There is no connection. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSurface className="p-5 sm:p-7">
      <p className="jp-page-eyebrow">A story for this lesson</p>
      {quiz && (
        <>
          <h2 className="mt-2 font-serif text-2xl leading-tight text-[var(--jp-ink)] sm:text-3xl">{quiz.title}</h2>
          <div className="mt-4 max-w-[62ch] space-y-3.5">
            {quiz.description.split(/\n\s*\n/).filter(Boolean).map((paragraph, index) =>
              paragraph.startsWith("— ") ? (
                <p key={index} className="text-sm text-[var(--jp-muted)]">{paragraph.slice(2)}</p>
              ) : (
                <p key={index} className="text-base leading-relaxed text-[var(--jp-ink)]">{paragraph}</p>
              ),
            )}
          </div>
          <p className="mt-6 border-t border-[var(--jp-border)] pt-5 text-sm text-[var(--jp-muted)]">
            {feedback ? "Thank you for reading." : "Answer in your own time. There is no pass or fail."}
          </p>
        </>
      )}

      {error && (
        <PortalBanner
          tone="danger"
          className="mt-4"
          action={!questions && <PortalButton variant="secondary" size="sm" onClick={() => setAttempt((count) => count + 1)}>Try again</PortalButton>}
        >
          {error}
        </PortalBanner>
      )}
      {!questions && !error && <PortalLoadingSkeleton rows={2} />}

      {questions?.map((question) => {
        const result = feedback?.find((item) => item.questionId === question.id);
        return (
          <fieldset key={question.id} disabled={Boolean(feedback) || busy} className="mt-6">
            <legend className="text-base font-semibold leading-snug text-[var(--jp-ink)]">{question.prompt}</legend>
            {question.question_type === "multiple_select" && <p className="mt-1 text-sm text-[var(--jp-muted)]">Choose all that fit.</p>}
            <div className="mt-3 grid gap-2">
              {question.options.map((option, index) => {
                const chosen = (answers[question.id] ?? []).includes(index);
                const right = Boolean(result?.correctOptions.includes(index));
                return (
                  <label
                    key={index}
                    className={`flex min-h-12 items-center gap-3 rounded-lg border px-4 py-2.5 text-sm text-[var(--jp-ink)] transition-colors ${feedback ? "" : "cursor-pointer hover:border-[var(--jp-accent)]"} ${
                      right || (chosen && !feedback) ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]" : "border-[var(--jp-border)] bg-[var(--jp-bg)]"
                    }`}
                  >
                    <input
                      type={question.question_type === "multiple_select" ? "checkbox" : "radio"}
                      name={question.id}
                      checked={chosen}
                      onChange={() => choose(question, index)}
                      className="h-4 w-4 shrink-0 accent-[var(--jp-accent)]"
                    />
                    <span className="min-w-0 flex-1">{option}</span>
                    {right && <CheckCircle2 role="img" aria-label="Right answer" className="h-4 w-4 shrink-0 text-[var(--jp-accent-ink)]" />}
                  </label>
                );
              })}
            </div>
            {result && (
              <p className="mt-2.5 flex items-start gap-2 text-sm leading-relaxed text-[var(--jp-ink)]">
                {result.isCorrect ? (
                  <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jp-accent-ink)]" />
                ) : (
                  <HelpCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--jp-copper-ink)]" />
                )}
                <span>
                  {result.isCorrect ? "Yes. " : "Not quite. "}
                  {result.explanation}
                </span>
              </p>
            )}
          </fieldset>
        );
      })}

      {questions && !feedback && (
        <PortalButton className="mt-6 w-full sm:w-auto" disabled={busy || questions.some((question) => !answers[question.id]?.length)} onClick={() => void submit()}>
          {busy ? "One moment..." : "Send my answers"}
        </PortalButton>
      )}
      {feedback && onNext && (
        <PortalButton className="mt-6 w-full sm:w-auto" onClick={onNext}>
          Open the next lesson
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </PortalButton>
      )}
    </PortalSurface>
  );
}
