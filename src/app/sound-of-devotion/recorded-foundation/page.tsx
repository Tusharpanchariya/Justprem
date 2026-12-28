import { CoursePage } from "./CoursePage";
import { familyCount, publishedCourseReviews } from "@/lib/academy/family";
import { LEVEL_1_ID } from "@/lib/coursePricing";

/** New students and newly published reviews show within five minutes. */
export const revalidate = 300;

export default async function RecordedFoundationRoute() {
  const [family, reviews] = await Promise.all([familyCount(LEVEL_1_ID), publishedCourseReviews(LEVEL_1_ID)]);
  return <CoursePage family={family} reviews={reviews} />;
}
