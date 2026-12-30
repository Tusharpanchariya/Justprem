import { redirectToFreeLesson } from "@/lib/lessonVideo";

/** Lesson one is free for everyone. */
export function GET(request: Request) {
  return redirectToFreeLesson(new URL(request.url).searchParams.get("lang"));
}
