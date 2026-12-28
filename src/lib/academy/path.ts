import { COURSE_MODULES } from "@/data/courseData";

export const lessons = COURSE_MODULES.flatMap((m) =>
  m.lessons.map((l) => ({
    id: l.id,
    moduleId: m.id,
    module: m.title,
    label: l.lessonNumber + " " + l.title,
  })),
);
export function completedModules(done: Set<string>) {
  return COURSE_MODULES.filter((m) => m.lessons.length && m.lessons.every((l) => done.has(l.id)));
}
export type Entry = {
  id: string;
  lesson_id: string | null;
  body: string;
  video_seconds: number | null;
  updated_at: string;
};
export type Question = Omit<Entry, "updated_at"> & {
  name: string;
  mine: boolean;
  answer: string | null;
  is_pinned: boolean;
  teacher_only: boolean;
  kind: string;
};
export type Journal = {
  name: string;
  enrolled: boolean;
  notes: Entry[];
  questions: Question[];
  hearts: Record<string, number>;
};
