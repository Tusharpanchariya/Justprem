import type { CourseReview } from "@/components/course/CourseReviews";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** Reviews of students who have the course, published by the team in admin. The chosen ones come first. */
export async function publishedCourseReviews(courseId: string): Promise<CourseReview[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("reviews")
    .select("id,name,rating,message,reply,show_name,featured_place,created_at")
    .eq("course_id", courseId)
    .eq("is_visible", true)
    .not("user_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return [];
  return data
    .map((row) => ({ id: row.id as string, name: row.show_name ? (row.name as string) : null, rating: Number(row.rating), message: row.message as string, reply: (row.reply as string | null) || null, place: (row.featured_place as number | null) ?? 99 }))
    .sort((a, b) => a.place - b.place);
}
