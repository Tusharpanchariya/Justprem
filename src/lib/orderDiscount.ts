import type { SupabaseClient } from "@supabase/supabase-js";
import { findCourseCode } from "@/lib/academy/codes";
import { courseLabel } from "@/lib/academy/courseHome";
import { giftBalance } from "@/lib/academy/gifts";
import { lovesDiscount } from "@/lib/academy/lovesMath";
import { applyCoupon } from "@/lib/coupons";
import type { OrderDiscount } from "@/lib/pricing";

type Line = { id: string; priceEUR: number; quantity: number };

/** What a typed code takes off this order. Shop coupons first, then the course codes of the team. */
export async function codeDiscount(admin: SupabaseClient | null, typed: string, lines: Line[], email: string): Promise<OrderDiscount | { error: string }> {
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
