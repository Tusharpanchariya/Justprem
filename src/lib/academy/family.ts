import type { CourseReview } from "@/components/course/CourseReviews";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** The owner's own count of his students on 28 December 2026. Everyone who joins after that moment is counted from the course records. */
const STUDENTS_BEFORE = 25;
const COUNTED_UNTIL = "2026-12-28T23:20:00Z";

/** How many people learn with us. Team and test accounts do not count. Null when it is not known, and then nothing is shown. */
export async function familyCount(courseId: string): Promise<number | null> {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data: joined, error } = await admin.from("course_enrollments").select("user_id").eq("course_id", courseId).eq("status", "active").gt("enrolled_at", COUNTED_UNTIL).limit(5000);
  if (error) return null;
  const ids = [...new Set(joined.map((row) => row.user_id as string))];
  let students = 0;
  for (let start = 0; start < ids.length; start += 100) {
    const part = ids.slice(start, start + 100);
    const [people, team] = await Promise.all([
      admin.from("profiles").select("id,email").in("id", part),
      admin.from("user_roles").select("user_id").in("user_id", part).neq("role", "student"),
    ]);
    if (people.error || team.error) return null;
    const ours = new Set(team.data.map((row) => row.user_id as string));
    students += people.data.filter((person) => !ours.has(person.id as string) && !/@justprem\.|^test|[-+.]test@/i.test((person.email as string | null) ?? "")).length;
  }
  return STUDENTS_BEFORE + students;
}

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
