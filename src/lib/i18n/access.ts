import { LANGUAGES_FOR_ALL, LANGUAGES_FOR_SOME } from "@/lib/i18n/languages";
import { isVoice, VOICES_FOR_ALL } from "@/lib/i18n/voices";
import { LEVEL_1_ID, opensCourse } from "@/lib/coursePricing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Only for the server. While the languages are open for some accounts only, these are the accounts that were given a
 * spoken language in the enrolments. Nobody else can get one then, because the checkout refuses it.
 */
const listed = (enrolled: string[]) => LANGUAGES_FOR_SOME && enrolled.some(isVoice);

export const languagesOpenFor = (enrolled: string[]) => LANGUAGES_FOR_ALL || listed(enrolled);
export const voicesOpenFor = (enrolled: string[]) => (LANGUAGES_FOR_ALL && VOICES_FOR_ALL) || listed(enrolled);

/** The active courses of the person behind this request, confirmed by Supabase. */
async function visitorCourses(): Promise<string[]> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return [];
    const { data: rows } = await supabase.from("course_enrollments").select("course_id").eq("user_id", data.user.id).eq("status", "active");
    return (rows ?? []).map((row) => row.course_id as string);
  } catch {
    return [];
  }
}
/** Not looked up while it would not matter. */
const coursesIfNeeded = async () => (LANGUAGES_FOR_SOME ? visitorCourses() : []);
export const languagesOpenForVisitor = async () => languagesOpenFor(await coursesIfNeeded());
export const voicesOpenForVisitor = async () => voicesOpenFor(await coursesIfNeeded());
export const visitorHasLevel1 = async () => opensCourse(await visitorCourses(), LEVEL_1_ID);
