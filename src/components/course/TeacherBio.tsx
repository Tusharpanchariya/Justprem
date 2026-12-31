import type { Instructor } from "@/data/courseData";

/** A teacher's full bio. "Know more" opens the teacher's own Instagram in a new tab. */
export function TeacherBio({ teacher, className }: { teacher: Instructor; className?: string }) {
  return (
    <div className={className}>
      <div className="space-y-4">
        {teacher.bio.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </div>
      <a
        href={teacher.instagram}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-flex min-h-11 items-center text-xs font-semibold uppercase tracking-widest text-[#ad684d] transition-colors hover:text-charcoal"
      >
        Know more<span className="sr-only"> about {teacher.name} on Instagram</span>&nbsp;<span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}
