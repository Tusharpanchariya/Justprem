"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { formatMoney, hasRupeePrice, rupeesFor } from "@/lib/academy/courseCheckout";
import { SIX_MONTH_ID } from "@/lib/coursePricing";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { CODE_PRICES, getCoursePrice, type LivePrices } from "@/lib/livePrices";

const Prices = createContext<{ prices: LivePrices; now: number }>({ prices: CODE_PRICES, now: 0 });

/** Starts with the answer of the server, so a prerendered page never mismatches, and then keeps up with the panel and the clock. */
export function LivePricesProvider({ initial, builtAt, children }: { initial: LivePrices; builtAt: number; children: ReactNode }) {
  const [prices, setPrices] = useState(initial);
  const [now, setNow] = useState(builtAt);

  useEffect(() => {
    let open = true;
    const refresh = () => {
      setNow(Date.now());
      fetch("/api/prices", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((fresh: LivePrices | null) => {
          if (open && fresh) setPrices(fresh);
        })
        .catch(() => {});
    };
    const onReturn = () => document.visibilityState === "visible" && refresh();
    refresh();
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      open = false;
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, []);

  // A page left open changes to the main price at the moment an offer ends.
  useEffect(() => {
    const next = Math.min(...Object.values(prices.courses).map(({ endsAt }) => (endsAt ? Date.parse(endsAt) : Infinity)).filter((end) => end > now));
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(Math.max(0, next - Date.now()) + 50, 2 ** 31 - 1));
    return () => window.clearTimeout(timer);
  }, [prices, now]);

  return <Prices value={useMemo(() => ({ prices, now }), [prices, now])}>{children}</Prices>;
}

export const useLivePrices = () => useContext(Prices);

export function useCoursePrice(courseId: string) {
  const { prices, now } = useLivePrices();
  return getCoursePrice(courseId, prices, now);
}

/** Writes a course price the way this visitor pays it: in rupees for a visitor in India, in euros everywhere else. */
export function useCourseMoney(courseId: string) {
  const { upiINR } = useLivePrices().prices;
  const rupees = Boolean(upiINR) && (hasRupeePrice(courseId) || courseId === SIX_MONTH_ID);
  /** `offer` says which of the two prices it is: the one during the offer, or the main one. */
  const money = (priceEUR: number, offer: boolean) => (rupees ? formatMoney(rupeesFor(upiINR!, courseId, offer), "INR") : formatMoney(priceEUR));
  /** Is the offer really half of the main price, in the money this visitor pays? */
  const half = (offerEUR: number, mainEUR: number) => (rupees ? rupeesFor(upiINR!, courseId, true) * 2 === rupeesFor(upiINR!, courseId, false) : offerEUR * 2 === mainEUR);
  return { rupees, money, half };
}

/** The harmoniums of the shop with their prices and stock of today. */
export function useHarmoniums() {
  const { harmoniums, inStock } = useLivePrices().prices;
  return useMemo(() => mockHarmoniums.map((product) => ({ ...product, priceEUR: harmoniums[product.id] ?? product.priceEUR,
    availability: product.availability === "SOLD_OUT" ? product.availability : inStock.includes(product.id) ? "IN_STOCK" : "ON_DEMAND",
  })), [harmoniums, inStock]);
}
