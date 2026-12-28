import type { SupabaseClient } from "@supabase/supabase-js";
import { CODE_CLOSED_TEXT, findCourseCode } from "@/lib/academy/codes";
import { courseLabel } from "@/lib/academy/courseHome";
import { giftBalance } from "@/lib/academy/gifts";
import { lovesDiscount } from "@/lib/academy/lovesMath";
import { applyCoupon } from "@/lib/coupons";
import { isCourseProduct } from "@/lib/coursePricing";
import type { OrderDiscount } from "@/lib/pricing";

type Line = { id: string; priceEUR: number; quantity: number };

/**
 * The harmonium codes that the team makes, pauses and ends in the panel. A code in this list always decides,
 * so pausing it there stops it here as well. Null means the list does not know the code.
 */
async function teamCoupon(admin: SupabaseClient, typed: string, lines: Line[]): Promise<OrderDiscount | { error: string } | null> {
  const { data } = await admin
    .from("coupons")
    .select("code,description,percent_off,fixed_discount_eur,is_active,expires_at")
    .eq("code", typed.trim().toUpperCase())
    .maybeSingle();
  if (!data) return null;
  if (!data.is_active || (data.expires_at && new Date(data.expires_at) < new Date())) return { error: CODE_CLOSED_TEXT };
  const goods = lines.filter((line) => !isCourseProduct(line.id)).reduce((sum, line) => sum + line.priceEUR * line.quantity, 0);
  if (!goods) return { error: "This code is for our harmoniums. Add one to your order to use it." };
  const off = data.fixed_discount_eur === null ? (goods * Number(data.percent_off)) / 100 : Number(data.fixed_discount_eur);
  return { kind: "coupon", code: data.code, description: data.description, discount: Number(Math.min(off, goods).toFixed(2)) };
}

/** What a typed code takes off this order. Shop coupons first, then the course codes of the team. */
export async function codeDiscount(admin: SupabaseClient | null, typed: string, lines: Line[], email: string): Promise<OrderDiscount | { error: string }> {
  const team = admin && (await teamCoupon(admin, typed, lines));
  if (team) return team;
  const coupon = applyCoupon(typed, lines.reduce((sum, line) => sum + line.priceEUR * line.quantity, 0));
  if (coupon) return { kind: "coupon", ...coupon };
  if (!admin) return { error: "That code is not valid." };

  const found = await findCourseCode(admin, typed, email);
  if ("error" in found) return found;
  const { code, courseId, percentOff } = found.code;
  const line = lines.find((entry) => entry.id === courseId);
  if (!line) return { error: `This code opens ${courseLabel(courseId)}. Add that course to your order to use it.` };
  return {
    kind: "code",
    code,
    courseId,
    description: percentOff === 100 ? `${courseLabel(courseId)}, with our love` : `${percentOff}% off ${courseLabel(courseId)}`,
    discount: Math.round(line.priceEUR * percentOff) / 100,
  };
}

/** What the student's own loves take off. The number comes from the database, never from the browser. */
export async function giftDiscount(admin: SupabaseClient, userId: string, wanted: number, lines: Line[]): Promise<OrderDiscount | { error: string }> {
  const balance = await giftBalance(admin, userId);
  const { loves, discount } = lovesDiscount(lines, Math.min(wanted, balance.loves), balance.lovesPerEuro);
  if (!loves || loves < Math.min(wanted, lovesDiscount(lines, wanted, balance.lovesPerEuro).loves)) return { error: "You have fewer loves now than before. Please choose again." };
  return { kind: "loves", code: null, loves, description: `Your gift, ${loves} loves`, discount };
}
