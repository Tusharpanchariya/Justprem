"use client";

import { useState } from "react";
import { displayPrice, upiLink } from "@/lib/academy/courseCheckout";

/** How to pay an order by UPI to our own address. */
export function UpiSteps({ upiTo, amount, code }: { upiTo: string; amount: number; code: string }) {
  const [copied, setCopied] = useState(false);
  const link = upiLink(upiTo, amount, code);
  const copy = async () => {
    try { await navigator.clipboard.writeText(upiTo); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <>
      <h3 className="font-serif text-xl"><span>Pay by UPI:</span> <span data-no-translate>{displayPrice(amount, "INR")}</span></h3>
      <p>Open your UPI app, such as Google Pay, PhonePe or Paytm, and send this amount to:</p>
      <p className="flex flex-wrap items-center gap-3">
        <strong className="break-all text-lg" data-no-translate>{upiTo}</strong>
        <button type="button" onClick={() => void copy()} className="min-h-11 cursor-pointer border border-forest px-4 text-sm text-forest hover:bg-forest hover:text-ivory">{copied ? "Copied" : "Copy"}</button>
      </p>
      <p>Write this order number in the message: <strong className="break-all" data-no-translate>{code}</strong></p>
      {link && <a href={link} className="inline-block bg-forest px-5 py-3 text-ivory md:hidden">Open my UPI app</a>}
    </>
  );
}
