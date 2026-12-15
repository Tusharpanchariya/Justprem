"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mail, Shield, BookOpen, Music } from "lucide-react";
import { StudentShell, type ThemePreference } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { PortalPageHeading, PortalSurface } from "@/components/student/PortalUI";

export default function StudentHelpPage() {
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
      pageContext="Help & Support"
    >
      <div className="space-y-8">
        <PortalPageHeading
          eyebrow="Student Guidance"
          title="Help & Support"
          description="Practical guidance for navigating your course lessons, Practice Studio instruments, account security, and direct teacher support."
        />

        <PortalSurface className="grid divide-y divide-[var(--jp-border)] md:grid-cols-2 md:divide-x">
          <div className="flex flex-col justify-between gap-4 p-6 sm:p-8">
            <div>
              <BookOpen className="h-5 w-5 text-[var(--jp-accent)]" />
              <h2 className="mt-3 font-serif text-2xl text-[var(--jp-ink)]">Course &amp; Lessons</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                Work through Modules 01–05 at your own pace. Lesson worksheets and module study guides can be opened from the Downloads tab beneath the lesson player or in Resources.
              </p>
            </div>
            <Link href="/student" className="text-sm font-semibold text-[var(--jp-accent)] hover:underline">
              Open My Courses →
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-4 p-6 sm:p-8">
            <div>
              <Music className="h-5 w-5 text-[var(--jp-copper-ink)]" />
              <h2 className="mt-3 font-serif text-2xl text-[var(--jp-ink)]">Practice Studio Audio</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                Tap any key or click Hear Sound once to activate browser harmonium audio, then explore Kirtans, Scales, Family Chords, and the Sound Room Tanpura &amp; Tabla.
              </p>
            </div>
            <Link href="/practice-studio" className="text-sm font-semibold text-[var(--jp-accent)] hover:underline">
              Open Practice Studio →
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-4 p-6 sm:p-8">
            <div>
              <Shield className="h-5 w-5 text-[var(--jp-accent)]" />
              <h2 className="mt-3 font-serif text-2xl text-[var(--jp-ink)]">Two-Device Security Limit</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                Your enrollment allows up to two active browsers/devices at a time. You can review or sign out any inactive device anytime inside Settings.
              </p>
            </div>
            <Link href="/student/settings?tab=devices" className="text-sm font-semibold text-[var(--jp-accent)] hover:underline">
              Manage Active Devices →
            </Link>
          </div>

          <div className="flex flex-col justify-between gap-4 p-6 sm:p-8">
            <div>
              <Mail className="h-5 w-5 text-[var(--jp-copper-ink)]" />
              <h2 className="mt-3 font-serif text-2xl text-[var(--jp-ink)]">Direct Support</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                For questions about your course access, harmonium practice, or billing, write directly to our team anytime.
              </p>
            </div>
            <a
              href="mailto:connect@justprem.shop"
              className="text-sm font-semibold text-[var(--jp-copper-ink)] hover:underline"
            >
              connect@justprem.shop →
            </a>
          </div>
        </PortalSurface>
      </div>
    </StudentShell>
  );
}
