import type { SupabaseClient } from "@supabase/supabase-js";
import { TEAM_EMAIL } from "@/lib/teamEmail";

export const CODE_CLOSED_TEXT = `This code is not working any more. Write to us at ${TEAM_EMAIL} and we will help you.`;
export const CODE_USED_TEXT = `You have used this code already. Sign in to open your course, or write to us at ${TEAM_EMAIL}.`;

/** "Sound of Devotion 108" and "soundofdevotion108" are the same code. */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 40);

export type CourseCode = { code: string; courseId: string; percentOff: number };

/** Looks a code up and checks its limits for one person. Every check happens in the database. */
export async function findCourseCode(admin: SupabaseClient, typed: string, email: string): Promise<{ code: CourseCode } | { error: string }> {
  const code = normalizeCode(typed);
  if (code.length < 3) return { error: CODE_CLOSED_TEXT };
  const [{ data: row }, { data: state }] = await Promise.all([
    admin.from("course_codes").select("code,course_id,percent_off").eq("code", code).maybeSingle(),
    admin.rpc("check_course_code", { p_code: code, p_email: email.trim().toLowerCase() }),
  ]);
  if (state === "used") return { error: CODE_USED_TEXT };
  if (!row || state !== "ok") return { error: CODE_CLOSED_TEXT };
  return { code: { code: row.code, courseId: row.course_id, percentOff: row.percent_off } };
}
