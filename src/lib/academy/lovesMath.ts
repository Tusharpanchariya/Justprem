import { LEVEL_1_ID } from "@/lib/coursePricing";

/** Loves can pay for a harmonium, Level 2 or the book. Level 1 is where they come from. */
export const lovesCanPayFor = (productId: string) => productId !== LEVEL_1_ID;

export const toCents = (amount: number) => Math.round(amount * 100) / 100;

/** The part of an order that loves may pay, in loves and in euros. */
export function lovesDiscount(lines: { id: string; priceEUR: number; quantity: number }[], loves: number, lovesPerEuro: number) {
  const open = lines.filter((line) => lovesCanPayFor(line.id)).reduce((sum, line) => sum + line.priceEUR * line.quantity, 0);
  const used = Math.min(Math.max(0, Math.floor(loves)), Math.ceil(open * lovesPerEuro));
  return { loves: used, discount: Math.min(open, toCents(used / lovesPerEuro)) };
}
