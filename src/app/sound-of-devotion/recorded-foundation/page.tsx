import { CoursePage } from "./CoursePage";
import { publishedCourseReviews } from "@/lib/academy/courseReviews";
import { LEVEL_1_ID } from "@/lib/coursePricing";

/** Newly published reviews show within five minutes. */
export const revalidate = 300;

export default async function RecordedFoundationRoute() {
  return <CoursePage reviews={await publishedCourseReviews(LEVEL_1_ID)} />;
}
