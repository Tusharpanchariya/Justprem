"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { COURSE_META, INSTRUCTORS } from "@/data/courseData";
import { CourseHero } from "@/components/course/CourseHero";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";
import { CourseFAQ } from "@/components/course/CourseFAQ";
import { EnrollmentModal } from "@/components/course/EnrollmentModal";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { isCourseComingSoon } from "@/lib/courseAvailability";

/** Lesson one, free, beside the whole course. Its locked lessons lead back here with ?enroll=1. */
const LESSONS_URL = "/sound-of-devotion/recorded-foundation/watch";

function RecordedFoundationPage() {
  const router = useRouter();
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [checkingEnrollmentAuth, setCheckingEnrollmentAuth] = useState(false);
  const [enrollmentGateNotice, setEnrollmentGateNotice] = useState("");
  const [studentInfo, setStudentInfo] = useState<{
    id: string;
    email: string;
    fullName: string;
    phone: string;
  } | null>(null);

  const startEnrollmentFlow = useCallback(async () => {
    if (checkingEnrollmentAuth) return;
    setCheckingEnrollmentAuth(true);
    setEnrollmentGateNotice("");

    try {
      const response = await fetch(`/api/courses/${COURSE_META.id}/enroll-intent`, {
        method: "POST",
        cache: "no-store",
      });

      const data = (await response.json()) as {
        authorized?: boolean;
        alreadyEnrolled?: boolean;
        loginUrl?: string;
        error?: string;
        student?: { id: string; email: string; fullName: string; phone: string };
      };

      if (response.status === 401 && data.loginUrl) {
        router.push(data.loginUrl);
        return;
      }

      if (data.alreadyEnrolled) {
        router.push("/student");
        return;
      }

      if (!response.ok || !data.authorized || !data.student) {
        setEnrollmentGateNotice(data.error || "Unable to verify enrollment eligibility.");
        return;
      }

      setStudentInfo(data.student);
      setIsEnrollModalOpen(true);
    } catch {
      setEnrollmentGateNotice("Could not verify your student session. Please try again.");
    } finally {
      setCheckingEnrollmentAuth(false);
    }
  }, [checkingEnrollmentAuth, router]);

  // If the visitor just returned from login/signup with ?enroll=1, resume enrollment automatically.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("enroll") === "1") {
      params.delete("enroll");
      const cleanQuery = params.toString();
      const nextUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}`;
      window.history.replaceState({}, "", nextUrl);
      queueMicrotask(() => {
        void startEnrollmentFlow();
      });
    }
  }, [startEnrollmentFlow]);

  return (
    <div className="bg-ivory text-charcoal min-h-screen selection:bg-[#d9b29c] selection:text-forest">
      {enrollmentGateNotice && (
        <div className="max-w-7xl mx-auto px-6 md:px-12 pt-4">
          <div role="status" className="border border-[#ad684d]/40 bg-[#fbf5ee] px-4 py-3 text-xs text-charcoal flex items-center justify-between gap-4">
            <span>{enrollmentGateNotice}</span>
            <button type="button" onClick={() => setEnrollmentGateNotice("")} className="underline text-[#ad684d]">Dismiss</button>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <CourseHero
        lessonsUrl={LESSONS_URL}
      />

      <div className="mx-auto max-w-4xl space-y-16 px-4 pb-20 pt-6 sm:px-6">
        <CourseCurriculumAccordion
          freeLessonUrl={LESSONS_URL}
          isOpening={checkingEnrollmentAuth}
          onSelectLockedLesson={() => void startEnrollmentFlow()}
        />

        <section id="instructors">
          <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Your teachers</h2>
          <div className="mt-6 grid gap-8 sm:grid-cols-2">
            {INSTRUCTORS.map((teacher) => (
              <div key={teacher.name} className="flex items-center gap-5">
                <Image src={teacher.image} alt={teacher.name} width={112} height={140} className="h-[140px] w-28 shrink-0 object-cover" />
                <div>
                  <h3 className="font-serif text-2xl text-charcoal">{teacher.name}</h3>
                  <p className="mt-1 text-base leading-6 text-charcoal/75">{teacher.credentials[0]}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <CourseFAQ />
      </div>

      {/* Direct Enrollment Modal */}
      <EnrollmentModal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
        student={studentInfo}
      />
    </div>
  );
}

export default function RecordedFoundationRoute() {
  if (isCourseComingSoon("recorded-bhakti-foundation")) {
    return <CourseInterestRegistration courseId="recorded-bhakti-foundation" courseTitle="Just Prem – Sound of Devotion · Level 1 (108 Suro Course)" />;
  }
  return <RecordedFoundationPage />;
}
