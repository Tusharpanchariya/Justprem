"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { COURSE_META, COURSE_PILLARS, INSTRUCTORS, Lesson, CourseModule } from "@/data/courseData";
import { CourseHero } from "@/components/course/CourseHero";
import { CourseCurriculumAccordion } from "@/components/course/CourseCurriculumAccordion";
import { VideoPreviewModal } from "@/components/course/VideoPreviewModal";
import { CourseFAQ } from "@/components/course/CourseFAQ";
import { EnrollmentModal } from "@/components/course/EnrollmentModal";
import { Check } from "lucide-react";
import { CourseInterestRegistration } from "@/components/course/CourseInterestRegistration";
import { isCourseComingSoon } from "@/lib/courseAvailability";

function RecordedFoundationPage() {
  const router = useRouter();
  const [selectedPreviewLesson, setSelectedPreviewLesson] = useState<{
    lesson: Lesson;
    module: CourseModule;
  } | null>(null);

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

      if (response.status === 409 && data.alreadyEnrolled) {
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

  const handleSelectLessonForPreview = (lesson: Lesson, module: CourseModule) => {
    setSelectedPreviewLesson({ lesson, module });
  };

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
        onEnrollClick={() => void startEnrollmentFlow()}
        isStarting={checkingEnrollmentAuth}
      />

      {/* Main Layout Container */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-10 lg:py-16">
        <div className="space-y-16">
            {/* The 3 Pillars Section */}
            <section id="overview" className="border-b border-charcoal/15 pb-16">
              <p className="text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs mb-3">
                —&nbsp;&nbsp; 01 / THE THREE PILLARS
              </p>
              <h2 className="font-serif text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.88] text-charcoal">
                A Gentle First Step<br />
                <em className="text-[#ad684d]">Into Devotional Music</em>
              </h2>
              <p className="mt-4 text-sm md:text-base text-charcoal/75 leading-relaxed max-w-2xl">
                A beginner-friendly introduction for anyone who has never played harmonium, does not know musical notes or feels shy about singing. No previous musical experience is needed.
              </p>

              <div className="mt-10 grid sm:grid-cols-3 gap-6">
                {COURSE_PILLARS.map((pillar) => (
                  <div
                    key={pillar.number}
                    className="border border-charcoal/15 bg-[#fbf9f4] p-6 flex flex-col justify-between hover:border-charcoal/30 transition-colors shadow-sm"
                  >
                    <div>
                      <span className="text-[10px] font-mono tracking-widest text-[#ad684d] block mb-2">
                        PILLAR {pillar.number}
                      </span>
                      <h3 className="font-serif text-2xl text-charcoal mb-1">
                        {pillar.pillar}
                      </h3>
                      <h4 className="text-xs uppercase tracking-wider font-semibold text-charcoal/60 mb-3">
                        {pillar.title}
                      </h4>
                      <p className="text-xs text-charcoal/70 leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-charcoal/10 flex items-center justify-between text-[11px] text-[#567262] font-medium">
                      <span>Beginner Friendly</span>
                      <span>✦</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* What You Will Learn (Udemy / Coursera gold standard skills matrix) */}
            <section className="border-b border-charcoal/15 pb-16">
              <p className="text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs mb-3">
                —&nbsp;&nbsp; 02 / LEARNING OUTCOMES
              </p>
              <h2 className="font-serif text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.88] text-charcoal">
                Your First Musical Foundations
              </h2>
              <p className="mt-3 text-sm text-charcoal/70">
                By the end of this course, you will be able to:
              </p>

              <div className="mt-8 grid sm:grid-cols-2 gap-4">
                {[
                  "Understand the basics of music and recognise notes on your harmonium",
                  "Get comfortable with the harmonium, including the keys, hand position and bellows",
                  "Sing basic Sargam exercises and connect your voice with the harmonium",
                  "Understand the difference between major and minor scales",
                  "Play four foundational major and minor scales: A, B, C and D",
                  "Play four foundational major and minor chords: A, B, C and D",
                  "Understand simple chord families and progressions",
                  "Sing and play your first devotional kirtans",
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3.5 bg-white/60 border border-charcoal/10 rounded">
                    <Check className="w-4 h-4 text-[#567262] shrink-0 mt-0.5" />
                    <span className="text-xs text-charcoal/85 leading-relaxed">{item}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Curriculum Accordion */}
            <CourseCurriculumAccordion
              onSelectLessonForPreview={handleSelectLessonForPreview}
            />

            {/* Instructors Section */}
            <section id="instructors" className="border-b border-charcoal/15 pb-16">
              <div className="max-w-3xl mb-10">
                <p className="text-[10px] uppercase tracking-[0.22em] text-wood md:text-xs mb-3">
                  —&nbsp;&nbsp; YOUR GUIDES & TEACHERS
                </p>
                <h2 className="font-serif text-[clamp(2.2rem,4vw,3.6rem)] leading-[0.88] text-charcoal">
                  Walk with Experienced<br />
                  <em className="text-[#ad684d]">Devotional Guides</em>
                </h2>
                <p className="mt-4 text-sm text-charcoal/70">
                  Every lesson is taught with humility, presence, and deep spiritual care. Meet the teachers who walk beside you:
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                {INSTRUCTORS.map((teacher, idx) => (
                  <div key={idx} className="border border-charcoal/15 bg-white/60 p-6 flex flex-col justify-between">
                    <div>
                      <div className="relative aspect-[4/5] w-full mb-5 overflow-hidden shadow-sm bg-[#f1ede3]">
                        <Image
                          src={teacher.image}
                          alt={teacher.name}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <p className="text-[10px] uppercase tracking-widest text-[#ad684d] font-semibold mb-1">
                        {teacher.role}
                      </p>
                      <h3 className="font-serif text-2xl text-charcoal mb-3">
                        {teacher.name}
                      </h3>
                      <p className="text-xs text-charcoal/75 leading-relaxed mb-4">
                        {teacher.bio}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-charcoal/10 space-y-1.5">
                      {teacher.credentials.map((cred, cIdx) => (
                        <div key={cIdx} className="flex items-start gap-1.5 text-[11px] text-charcoal/70">
                          <span className="text-[#567262]">•</span>
                          <span>{cred}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Course FAQ */}
            <CourseFAQ />
        </div>
      </div>

      {/* Video Preview Modal */}
      <VideoPreviewModal
        lesson={selectedPreviewLesson?.lesson || null}
        module={selectedPreviewLesson?.module || null}
        onClose={() => setSelectedPreviewLesson(null)}
        onEnrollClick={() => {
          setSelectedPreviewLesson(null);
          void startEnrollmentFlow();
        }}
      />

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
