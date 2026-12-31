import type { SupabaseClient } from "@supabase/supabase-js";
import { CODE_CLOSED_TEXT, findCourseCode } from "@/lib/academy/codes";
import { courseLabel } from "@/lib/academy/courseHome";
import { giftBalance } from "@/lib/academy/gifts";
import { lovesDiscount } from "@/lib/academy/lovesMath";
import { applyCoupon } from "@/lib/coupons";
import { isCourseProduct } from "@/lib/coursePricing";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { productRowId } from "@/lib/livePrices";
import type { OrderDiscount } from "@/lib/pricing";

type Line = { id: string; priceEUR: number; quantity: number };

/** Codes that take their amount off every harmonium in the order, not once off the whole order. */
const OFF_EACH_HARMONIUM = new Set(["JADE100"]);

export const COUPON_USED_TEXT = "This code has been used already.";

/**
 * How many orders have used a code. A bank transfer counts from the moment it is ordered.
 * An order that somebody left before paying, or that was given back, does not use the code up.
 */
export async function couponUses(admin: SupabaseClient, code: string, exceptOrder?: string) {
  const { data, error } = await admin.from("checkout_orders").select("id,payment_status,payment_provider").eq("order_snapshot->>couponCode", code);
  if (error) throw new Error("The code could not be checked just now. Please try again.");
  return data.filter(
    (order) => order.id !== exceptOrder && !["pending", "refunded", "wise_declined"].includes(order.payment_status) && !(order.payment_status === "awaiting_payment" && order.payment_provider !== "wise"),
  ).length;
}

/** Stops a second order that was prepared in another tab with the same one-time code. */
export async function refuseUsedCoupon(admin: SupabaseClient, code: string, orderId: string) {
  const { data } = await admin.from("coupons").select("max_uses").eq("code", code).maybeSingle();
  if (data?.max_uses && (await couponUses(admin, code, orderId)) >= data.max_uses) throw new Error(COUPON_USED_TEXT);
}

/**
 * The harmonium codes that the team makes, pauses and ends in the panel. A code in this list always decides,
 * so pausing it there stops it here as well. Null means the list does not know the code.
 */
async function teamCoupon(admin: SupabaseClient, typed: string, lines: Line[]): Promise<OrderDiscount | { error: string } | null> {
  const { data } = await admin
    .from("coupons")
    .select("code,description,percent_off,fixed_discount_eur,is_active,expires_at,max_uses,product_id,collaboration")
    .eq("code", typed.trim().toUpperCase())
    .maybeSingle();
  if (!data) return null;
  if (!data.is_active || (data.expires_at && new Date(data.expires_at) < new Date())) return { error: CODE_CLOSED_TEXT };
  if (data.max_uses && (await couponUses(admin, data.code)) >= data.max_uses) return { error: COUPON_USED_TEXT };
  const together = data.collaboration ? { collaboration: true as const } : {};
  if (data.product_id) {
    // A code for one instrument takes its amount off a single one of them, whatever else is in the order.
    const line = lines.find((entry) => mockHarmoniums.some(({ id, slug }) => id === entry.id && productRowId(slug) === data.product_id));
    if (!line) return { error: "This code is for another harmonium. Please write to us if you are not sure which one." };
    const off = data.fixed_discount_eur === null ? (line.priceEUR * Number(data.percent_off)) / 100 : Number(data.fixed_discount_eur);
    return { kind: "coupon", code: data.code, description: data.description, discount: Number(Math.min(off, line.priceEUR).toFixed(2)), ...together };
  }
  const harmoniums = lines.filter((line) => !isCourseProduct(line.id));
  const goods = harmoniums.reduce((sum, line) => sum + line.priceEUR * line.quantity, 0);
  if (!goods) return { error: "This code is for our harmoniums. Add one to your order to use it." };
  if (OFF_EACH_HARMONIUM.has(data.code) && data.fixed_discount_eur !== null) {
    const each = Number(data.fixed_discount_eur);
    const discount = harmoniums.reduce((sum, line) => sum + Math.min(each, line.priceEUR) * line.quantity, 0);
    return { kind: "coupon", code: data.code, description: data.description, discount: Number(discount.toFixed(2)), ...together };
  }
  const off = data.fixed_discount_eur === null ? (goods * Number(data.percent_off)) / 100 : Number(data.fixed_discount_eur);
  return { kind: "coupon", code: data.code, description: data.description, discount: Number(Math.min(off, goods).toFixed(2)), ...together };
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
