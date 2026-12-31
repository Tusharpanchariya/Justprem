import { LANGUAGES_FOR_ALL, LANGUAGES_FOR_SOME } from "@/lib/i18n/languages";
import { VOICES_FOR_ALL } from "@/lib/i18n/voices";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Only for the server: the accounts that may use the languages before everyone else, as user ids with commas between them. */
const listed = (userId: string | null | undefined) =>
  LANGUAGES_FOR_SOME && Boolean(userId) && (process.env.COURSE_LANGUAGES_FOR ?? "").split(",").some((id) => id.trim() === userId);

export const languagesOpenFor = (userId: string | null | undefined) => LANGUAGES_FOR_ALL || listed(userId);
export const voicesOpenFor = (userId: string | null | undefined) => (LANGUAGES_FOR_ALL && VOICES_FOR_ALL) || listed(userId);

/** The person behind this request, confirmed by Supabase. Nobody is asked for while it would not matter. */
async function visitorId() {
  if (!LANGUAGES_FOR_SOME) return null;
  try {
    const supabase = await createSupabaseServerClient();
    return (await supabase.auth.getUser()).data.user?.id ?? null;
  } catch {
    return null;
  }
}
export const languagesOpenForVisitor = async () => languagesOpenFor(await visitorId());
export const voicesOpenForVisitor = async () => voicesOpenFor(await visitorId());
