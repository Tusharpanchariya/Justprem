import type { SupabaseClient } from "@supabase/supabase-js";
import { toCents } from "@/lib/academy/lovesMath";
import { getCourseSettings } from "@/lib/academySettings";
import { LEVEL_1_ID } from "@/lib/coursePricing";

/** What a student can use now, and until when. */
export async function giftBalance(admin: SupabaseClient, userId: string) {
  const [{ data }, settings] = await Promise.all([
    admin.from("student_gift_balances").select("loves_left,expires_at").eq("user_id", userId).gt("expires_at", new Date().toISOString()).gt("loves_left", 0).order("expires_at"),
    getCourseSettings(LEVEL_1_ID),
  ]);
  const loves = (data ?? []).reduce((sum, gift) => sum + gift.loves_left, 0);
  return { loves, lovesPerEuro: settings.lovesPerEuro, euros: toCents(loves / settings.lovesPerEuro), until: (data?.[0]?.expires_at as string | undefined) ?? null };
}
