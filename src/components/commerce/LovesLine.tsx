"use client";

import { useEffect, useState } from "react";
import { lovesCanPayFor, lovesDiscount } from "@/lib/academy/lovesMath";
import type { CartItem } from "@/lib/context/CartContext";
import { formatEUR } from "@/lib/coursePricing";
import type { OrderDiscount } from "@/lib/pricing";

type Balance = { loves: number; lovesPerEuro?: number; until?: string | null };

/** "Use my loves" on the payment step. The server counts the same sum again. */
export function LovesLine({ items, applied, onApply }: { items: CartItem[]; applied: OrderDiscount | null; onApply: (gift: OrderDiscount) => void }) {
  const [balance, setBalance] = useState<Balance>({ loves: 0 });
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/checkout/loves", { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<Balance>) : null))
      .then((result) => result && setBalance(result))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const lovesPerEuro = balance.lovesPerEuro ?? 10;
  if (!balance.loves || !items.some((item) => lovesCanPayFor(item.id))) return null;
  const most = lovesDiscount(items, balance.loves, lovesPerEuro);
  const wanted = lovesDiscount(items, Math.min(balance.loves, Number(chosen ?? most.loves) || 0), lovesPerEuro);

  return (
    <div className="mt-6 border-l-[3px] border-[#B98559] pl-4">
      <label htmlFor="use-loves" className="block text-base text-charcoal">Use my loves</label>
      <p className="mt-1 text-sm leading-6 text-charcoal/75">
        You have ♡ {balance.loves} loves. They can take off up to {formatEUR(most.discount)}
        {balance.until ? `, until ${new Date(balance.until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}` : ""}.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <input id="use-loves" type="number" inputMode="numeric" min={1} max={most.loves} value={chosen ?? String(most.loves)} onChange={(event) => setChosen(event.target.value)} className="w-28 border border-charcoal/20 bg-transparent px-3 py-2 text-base focus:border-saffron focus:outline-none" />
        <button type="button" disabled={!wanted.loves} onClick={() => onApply({ kind: "loves", code: null, loves: wanted.loves, discount: wanted.discount, description: `Your gift, ${wanted.loves} loves` })} className="min-h-11 cursor-pointer border border-forest px-4 text-sm text-forest hover:bg-forest hover:text-ivory disabled:opacity-50">
          Take {formatEUR(wanted.discount)} off
        </button>
      </div>
      {applied && applied.kind !== "loves" && <p className="mt-2 text-sm text-charcoal/75">Loves and a code cannot be used together. The loves take the place of the code.</p>}
    </div>
  );
}
