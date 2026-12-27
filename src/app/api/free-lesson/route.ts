import { redirectToLessonVideo } from "@/lib/lessonVideo";

/** Lesson one is free for everyone. */
export function GET() {
  return redirectToLessonVideo("01.01");
}
