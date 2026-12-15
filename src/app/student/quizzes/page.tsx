"use client";

import { useEffect, useState } from "react";
import { StudentShell, type ThemePreference } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { QuizRunner } from "@/components/student/QuizRunner";
import { PortalPageHeading, PortalTabs } from "@/components/student/PortalUI";

const COURSE_QUIZZES = [
  { id: "quiz-module-1", label: "01 · Bhakti & Nada Yoga" },
  { id: "quiz-module-2", label: "02 · Harmonium & Notes" },
  { id: "quiz-module-3", label: "03 · Sargam & Voice" },
  { id: "quiz-module-4", label: "04 · Scales & Chords" },
  { id: "quiz-module-5", label: "05 · Progressions & Kirtan" },
] as const;

export default function StudentQuizzesPage() {
  const [selectedQuizId, setSelectedQuizId] = useState<string>(COURSE_QUIZZES[0].id);
  const [studentMeta, setStudentMeta] = useState<{
    name: string;
    avatarUrl: string | null;
    mode: "local_preview" | "authenticated";
    theme: ThemePreference;
  }>({
    name: "Student",
    avatarUrl: null,
    mode: "authenticated",
    theme: "light",
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    studentApiFetch("/api/student/settings", { signal: controller.signal }, { ttlMs: 45_000 })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload?.profile) return;
        setStudentMeta({
          name: payload.profile.fullName || "Student",
          avatarUrl: payload.profile.avatarUrl || null,
          mode: payload.mode || "authenticated",
          theme: payload.settings?.theme || "light",
        });
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <StudentShell
      studentName={studentMeta.name}
      avatarUrl={studentMeta.avatarUrl}
      mode={studentMeta.mode}
      initialTheme={studentMeta.theme}
      pageContext="Quizzes"
    >
      <div className="space-y-8">
        <div className="space-y-4">
          <PortalPageHeading
            eyebrow="Module & Lesson Assessments"
            title="Quizzes"
            description="Check your musical understanding across each module. Practice-based lessons remain unlocked regardless of quiz scores."
          />

          <PortalTabs
            ariaLabel="Choose module quiz"
            activeId={selectedQuizId}
            onChange={(id) => setSelectedQuizId(id)}
            tabs={COURSE_QUIZZES.map((q) => ({ id: q.id, label: q.label }))}
          />
        </div>

        <QuizRunner quizId={selectedQuizId} />
      </div>
    </StudentShell>
  );
}
