"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, HelpCircle } from "lucide-react";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalLoadingSkeleton,
  PortalSurface,
} from "@/components/student/PortalUI";
import { studentApiFetch } from "@/lib/student/clientDataCache";

type QuizQuestionClient = {
  id: string;
  question_type: "multiple_choice" | "multiple_select" | "true_false";
  prompt: string;
  options: string[];
  sort_order: number;
};

type QuizAttemptSummary = {
  id: string;
  score_percent: number;
  passed: boolean;
  submitted_at: string;
};

type FeedbackItem = {
  questionId: string;
  isCorrect: boolean;
  chosenOptions: number[];
  correctOptions: number[];
  explanation: string;
  source?: string;
  lesson?: string;
};

export function QuizRunner({
  quizId,
  onCompleted,
}: {
  quizId: string;
  onCompleted?: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [quiz, setQuiz] = useState<{
    id: string;
    title: string;
    description: string;
    passing_score: number;
    allow_retake: boolean;
    questions: QuizQuestionClient[];
  } | null>(null);
  const [attempts, setAttempts] = useState<QuizAttemptSummary[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [checked,check]=useState<FeedbackItem>();
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [result, setResult] = useState<{
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
    passingScore: number;
    feedback: FeedbackItem[];
  } | null>(null);

  const loadQuiz = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const res = await studentApiFetch(`/api/student/quizzes/${encodeURIComponent(quizId)}`, { signal }, { ttlMs: 15_000 });
      const data = (await res.json()) as {
        error?: string;
        quiz?: typeof quiz;
        attempts?: QuizAttemptSummary[];
      };
      if (!res.ok || !data.quiz) {
        setError(data.error || "Could not load quiz.");
        return;
      }
      setQuiz(data.quiz);
      setAttempts(data.attempts ?? []);
      setActiveIndex(0);
      setAnswers({}); check(undefined);
      setResult(null);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError("Network error loading quiz.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    // This effect synchronizes quizId with the remote quiz endpoint on mount and selection changes.
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadQuiz(controller.signal);
    return () => controller.abort();
  }, [loadQuiz]);

  const selectOption = (q: QuizQuestionClient, optionIndex: number) => {
    if (result) return;
    check(undefined);
    setAnswers((prev) => {
      if (q.question_type === "multiple_select") {
        const current = prev[q.id] ?? [];
        const next = current.includes(optionIndex)
          ? current.filter((i) => i !== optionIndex)
          : [...current, optionIndex];
        return { ...prev, [q.id]: next };
      }
      return { ...prev, [q.id]: [optionIndex] };
    });
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await studentApiFetch(`/api/student/quizzes/${encodeURIComponent(quiz.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await res.json()) as typeof result & { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not grade quiz.");
        return;
      }
      setResult(data);
      if (onCompleted) onCompleted();
    } catch {
      setError("Unable to submit answers.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <PortalLoadingSkeleton rows={2} />;
  }

  if (error && !quiz) {
    return <PortalBanner tone="danger">{error}</PortalBanner>;
  }

  if (!quiz) return null;

  const currentQuestion = quiz.questions[activeIndex];
  const answeredCount = quiz.questions.filter((q) => (answers[q.id]?.length ?? 0) > 0).length;

  return (
    <PortalSurface className="p-4 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--jp-border)] pb-5">
        <div>
          <p className="jp-page-eyebrow">
            Knowledge Check
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">{quiz.title}</h2>
          {quiz.description && (
            <p className="mt-1.5 text-sm text-[var(--jp-muted)]">{quiz.description}</p>
          )}
        </div>
        {attempts.length > 0 && (
          <div className="flex flex-col items-start gap-1 text-xs sm:items-end">
            <PortalBadge variant={attempts[0].passed ? "sage" : "copper"}>
              Last score: <span className="jp-notation">{attempts[0].score_percent}%</span> ·{" "}
              Previous result
            </PortalBadge>
            <span className="text-[var(--jp-muted)]">{attempts.length} previous attempt(s)</span>
          </div>
        )}
      </div>

      {error && (
        <PortalBanner tone="danger" className="mt-4 text-xs">
          {error}
        </PortalBanner>
      )}

      {!result && currentQuestion && (
        <div className="mt-6 space-y-6">
          {/* Question Stepper Pills */}
          <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="Quiz questions">
            {quiz.questions.map((q, idx) => {
              const hasAnswer = (answers[q.id]?.length ?? 0) > 0;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`jp-notation h-9 min-w-10 rounded-md border px-3 text-xs font-semibold transition ${
                    idx === activeIndex
                      ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]"
                      : hasAnswer
                        ? "border-[var(--jp-accent)]/40 bg-[var(--jp-sage)] text-[var(--jp-ink)]"
                        : "border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-muted)] hover:border-[var(--jp-accent)]"
                  }`}
                >
                  Q{idx + 1}
                </button>
              );
            })}
          </div>

          <div>
            <p className="jp-notation text-xs font-semibold uppercase tracking-wider text-[var(--jp-muted)]">
              Question {activeIndex + 1} of {quiz.questions.length} ·{" "}
              {currentQuestion.question_type === "multiple_select"
                ? "Select all that apply"
                : currentQuestion.question_type === "true_false"
                  ? "True or False"
                  : "Single Choice"}
            </p>
            <p className="mt-2 font-serif text-xl leading-snug text-[var(--jp-ink)]">
              {currentQuestion.prompt}
            </p>

            <div className="mt-5 space-y-2.5">
              {currentQuestion.options.map((opt, optIdx) => {
                const selected = (answers[currentQuestion.id] ?? []).includes(optIdx);
                return (
                  <button
                    key={optIdx}
                    type="button"
                    onClick={() => selectOption(currentQuestion, optIdx)}
                    aria-pressed={selected}
                    className={`flex w-full items-center gap-3.5 rounded-lg border px-4 py-3.5 text-left text-sm transition ${
                      selected
                        ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]/55 font-semibold text-[var(--jp-ink)]"
                        : "border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]/60"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center border text-[11px] font-bold ${
                        currentQuestion.question_type === "multiple_select" ? "rounded-xs" : "rounded-full"
                      } ${
                        selected
                          ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]"
                          : "border-[var(--jp-border)] bg-[var(--jp-surface)]"
                      }`}
                    >
                      {selected ? "✓" : ""}
                    </span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <PortalButton variant="secondary" disabled={!answers[currentQuestion.id]?.length} onClick={async()=>{
            try{
              const res=await fetch("/api/student/quizzes/"+quizId,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({answers:{[currentQuestion.id]:answers[currentQuestion.id]},checkOnly:true})});
              if(!res.ok)throw Error();
              check((await res.json()).feedback[0]);
            }catch{setError("Could not check this answer. Please retry.")}
          }}>Check answer</PortalButton>
          {checked?.questionId===currentQuestion.id&&<div role="status">{checked.isCorrect?"Yes. ":"Not quite. Read this, and try once more. "}{checked.explanation} {checked.source} {checked.lesson&&<a className="underline" href={"/student/courses/recorded-bhakti-foundation/lessons/"+checked.lesson}>Watch lesson</a>}</div>}
          <div className="flex flex-col gap-3 border-t border-[var(--jp-border)] pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <PortalButton
                variant="secondary"
                size="sm"
                disabled={activeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              >
                Previous
              </PortalButton>
              <PortalButton
                variant="secondary"
                size="sm"
                disabled={activeIndex >= quiz.questions.length - 1}
                onClick={() => setActiveIndex((i) => Math.min(quiz.questions.length - 1, i + 1))}
              >
                Next Question
              </PortalButton>
            </div>

            <PortalButton
              variant="primary"
              className="w-full sm:w-auto"
              disabled={submitting || answeredCount < quiz.questions.length}
              onClick={() => void handleSubmit()}
            >
              {submitting ? "Scoring..." : `Submit Quiz (${answeredCount}/${quiz.questions.length})`}
            </PortalButton>
          </div>
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-6">
          <PortalBanner tone={result.passed ? "success" : "warning"}>
            <span className="font-semibold">
              Score: <span className="jp-notation">{result.scorePercent}%</span> ({result.correctCount}/
              {result.totalQuestions} correct) ·{" "}
              You can practise again at any time.
            </span>
          </PortalBanner>

          <div className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)]">
            {quiz.questions.map((q, idx) => {
              const item = result.feedback.find((f) => f.questionId === q.id);
              if (!item) return null;
              return (
                <div key={q.id} className="py-4 text-sm">
                  <div className="flex items-start gap-3">
                    {item.isCorrect ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                    ) : (
                      <HelpCircle className="h-5 w-5 shrink-0"/>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--jp-ink)]">
                        <span className="jp-notation mr-1.5 text-xs text-[var(--jp-muted)]">Q{idx + 1}.</span>
                        {q.prompt}
                      </p>
                      <p className="mt-1 text-xs text-[var(--jp-muted)]">
                        {!item.isCorrect&&"Not quite. Read this, and try once more. "}Correct answer: {item.correctOptions.map((o) => q.options[o]).join(", ")}
                      </p>
                      {item.source&&<p>{item.source}</p>}
                      {item.explanation && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--jp-ink)]">
                          <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--jp-copper-ink)]" />
                          <span>{item.explanation}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {quiz.allow_retake && (
            <PortalButton
              variant="secondary"
              onClick={() => {
                setResult(null);
                setAnswers({}); check(undefined);
                setActiveIndex(0);
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Retake Quiz
            </PortalButton>
          )}
        </div>
      )}
    </PortalSurface>
  );
}
