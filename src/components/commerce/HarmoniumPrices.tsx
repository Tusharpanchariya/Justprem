"use client";

import Link from "next/link";
import { useHarmoniums } from "@/hooks/useLivePrices";
import { getDeliveryFee } from "@/lib/pricing";

const euro = (amount: number) => `€${amount.toLocaleString("en-US")}`;
const deliveryOf = (product: { id: string; priceEUR: number }) => getDeliveryFee([{ id: product.id, priceEUR: product.priceEUR, quantity: 1 }]);

/** Under the price of one harmonium: what it costs with delivery, and what is not in it. */
export function HarmoniumPriceNote({ product }: { product: { id: string; priceEUR: number } }) {
  const delivery = deliveryOf(product);
  return <div className="mb-8 border border-charcoal/15 p-4 text-sm leading-relaxed text-charcoal">
    <dl className="space-y-1.5">
      <div className="flex justify-between gap-4"><dt>Harmonium</dt><dd>{euro(product.priceEUR)}</dd></div>
      <div className="flex justify-between gap-4"><dt>Delivery, India and international</dt><dd>{delivery ? euro(delivery) : "Included"}</dd></div>
      <div className="flex justify-between gap-4 border-t border-charcoal/15 pt-1.5 font-medium"><dt>You pay us</dt><dd>{euro(product.priceEUR + delivery)}</dd></div>
    </dl>
    <p className="mt-3"><strong className="font-medium">Not included:</strong> customs duty, VAT and import fees in your country. You pay them there.</p>
    <p className="mt-1">14 days to return it. <Link href="/harmonium-purchase-terms" className="underline underline-offset-2">Delivery, returns and terms</Link></p>
  </div>;
}

/** Every harmonium of the shop with its price of today. */
export function HarmoniumPriceTable() {
  const cell = "border-b border-charcoal/10 py-2 pr-3 align-top";
  return <table className="w-full border-collapse text-left">
    <thead><tr>{["Harmonium", "Price", "Delivery", "Total"].map((title) => <th key={title} scope="col" className="border-b border-charcoal/25 py-2 pr-3 font-medium text-charcoal">{title}</th>)}</tr></thead>
    <tbody>{useHarmoniums().filter(({ availability }) => availability !== "SOLD_OUT").map((product) => {
      const delivery = deliveryOf(product);
      return <tr key={product.id}>
        <td className={cell}>{product.name.replace(/Just Prem|ON DEMAND|"/g, "").replace(/\s+/g, " ").trim()}</td>
        <td className={cell}>{euro(product.priceEUR)}</td>
        <td className={cell}>{delivery ? euro(delivery) : "Included"}</td>
        <td className={`${cell} font-medium text-charcoal`}>{euro(product.priceEUR + delivery)}</td>
      </tr>;
    })}</tbody>
  </table>;
}
