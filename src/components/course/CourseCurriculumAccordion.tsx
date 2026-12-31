import Link from "next/link";
import { ChevronDown, Lock, Play } from "lucide-react";
import { CourseOfferUntil, CoursePrice } from "@/components/course/CoursePrice";
import { COURSE_MODULES } from "@/data/courseData";
import { LEVEL_1_ID } from "@/lib/coursePricing";

interface CourseCurriculumAccordionProps {
  freeLessonUrl: string;
  isOpening: boolean;
  onSelectLockedLesson: () => void;
  /** On the lesson page itself: lesson one is open, or playing. */
  current?: "open" | "playing";
}

const ROW =
  "flex min-h-12 w-full items-center gap-3 py-2 text-left text-base text-charcoal transition-colors hover:text-[#8e5239]";

/** Five modules, one open at a time. Lesson one plays free; a locked lesson leads to enrolment. */
export function CourseCurriculumAccordion({ freeLessonUrl, isOpening, onSelectLockedLesson, current }: CourseCurriculumAccordionProps) {
  return (
    <section id="curriculum" className="scroll-mt-24">
      <h2 className="font-serif text-3xl text-charcoal sm:text-4xl">Lessons</h2>
      <p className="mt-2 text-base text-charcoal/75">
        Lesson one is free. The rest open with the course, <CoursePrice courseId={LEVEL_1_ID} /><CourseOfferUntil courseId={LEVEL_1_ID} />.
      </p>

      <div className="mt-6 border-t border-charcoal/15">
        {COURSE_MODULES.map((module, index) => (
          <details key={module.id} name="course-modules" open={index === 0} className="group border-b border-charcoal/15">
            <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 py-4 [&::-webkit-details-marker]:hidden">
              <span className="w-7 shrink-0 font-serif text-xl text-[#8e5239]">{index + 1}</span>
              <h3 className="flex-1 font-serif text-xl text-charcoal sm:text-2xl">{module.title}</h3>
              <span className="shrink-0 text-sm text-charcoal/70">{module.lessons.length} lessons</span>
              <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-charcoal/60 transition-transform group-open:rotate-180" />
            </summary>

            <ul className="pb-4 sm:pl-11">
              {module.lessons.map((lesson) => (
                <li key={lesson.id}>
                  {lesson.isPreview ? (
                    <Link
                      href={freeLessonUrl}
                      aria-current={current ? "page" : undefined}
                      className={`${ROW} ${current ? "-mx-3 !w-auto bg-gradient-to-r from-[#d6864d]/30 to-[#dbe5df]/70 px-3" : ""}`}
                    >
                      {current === "playing" ? (
                        <span aria-hidden="true" className="jp-playing w-4 shrink-0 text-[#8e5239]"><i /><i /><i /></span>
                      ) : (
                        <Play aria-hidden="true" className="h-4 w-4 shrink-0 fill-current text-[#8e5239]" />
                      )}
                      <span className="flex-1">{lesson.title}</span>
                      <span className="text-sm font-medium text-[#8e5239]">Free</span>
                      <span className="text-sm tabular-nums text-charcoal/70">{lesson.duration}</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={onSelectLockedLesson}
                      disabled={isOpening}
                      className={`${ROW} cursor-pointer disabled:cursor-wait disabled:opacity-60`}
                    >
                      <Lock aria-hidden="true" className="h-4 w-4 shrink-0 text-charcoal/50" />
                      <span className="flex-1">
                        {lesson.title}
                        <span className="sr-only">, opens with the course</span>
                      </span>
                      <span className="text-sm tabular-nums text-charcoal/70">{lesson.duration}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  );
}
