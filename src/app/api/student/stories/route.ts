import { LEVEL_1_KIRTANS } from "@/data/kirtansLevel1";
import { STORIES, STORY_BOOKS, STORY_KIRTANS, type StoryLibrary } from "@/data/picturesAndStories/stories";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";

const library: StoryLibrary = {
  stories: STORIES,
  books: STORY_BOOKS,
  kirtans: LEVEL_1_KIRTANS.flatMap(({ id, title }) => {
    const words = STORY_KIRTANS.find((item) => item.id === id);
    return words ? [{ ...words, title }] : [];
  }),
};

/** The stories of the library, only for students of the course. */
export async function GET(request: Request) {
  const auth = await requireStudentApi(request, { requireCourseId: LEVEL_1_ID });
  if (!auth.ok) return auth.response;
  const response = jsonWithDeviceCookie(auth.ctx, library);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
