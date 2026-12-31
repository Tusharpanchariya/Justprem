"use client";

import Link from "next/link";
import { PolicyText } from "@/components/commerce/PolicyText";
import { applicablePurchasePolicies, HARMONIUM_POLICY_VERSION } from "@/lib/harmoniumPurchasePolicies";

export function PurchaseTermsAgreement({ courseTerms, countryCode, accepted, onAcceptedChange, showError }: { /** Only when the cart holds a course too. */ courseTerms?: string; countryCode: string; accepted: boolean; onAcceptedChange: (value: boolean) => void; showError: boolean }) {
  const policies = applicablePurchasePolicies(countryCode);
  return <section className="space-y-5 border border-wood/15 bg-sandstone/10 p-6 md:p-8" aria-labelledby="purchase-terms-heading">
    <div>
      <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-saffron">Purchase information · {HARMONIUM_POLICY_VERSION}</p>
      <h2 id="purchase-terms-heading" className="font-serif text-2xl text-charcoal">Before You Complete Your Purchase</h2>
      <p className="mt-3 text-sm leading-6 text-charcoal/70">What we are responsible for, and what you are responsible for. Open each line to read it in full.</p>
    </div>
    <div className="divide-y divide-charcoal/10 border-y border-charcoal/10">
      {policies.map((policy) => <details key={policy.id} open={policy.id === "glance"} className="py-3">
        <summary className="cursor-pointer list-none font-medium text-charcoal marker:hidden">{policy.title}<span className="float-right text-saffron" aria-hidden="true">+</span></summary>
        <div className="space-y-3 pt-3 text-sm leading-6 text-charcoal/75"><PolicyText text={policy.text} /></div>
      </details>)}
    </div>
    <p className="text-xs leading-5 text-charcoal/65">You can also <Link className="underline underline-offset-2" href="/harmonium-purchase-terms" target="_blank">read all the terms on one page</Link>. Your rights as a consumer in your own country stay the same.</p>
    <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-charcoal">
      <input type="checkbox" checked={accepted} onChange={(event) => onAcceptedChange(event.target.checked)} className="mt-1 h-4 w-4 accent-forest" required aria-describedby={showError ? "terms-error" : undefined} />
      <span>I have read and accept the <Link href="/harmonium-purchase-terms" target="_blank" className="underline">harmonium terms</Link>. I understand that <strong className="font-medium">customs duty, VAT and import fees in my country are not included</strong> and that I pay them, and that I pay the return courier if I change my mind. Handmade wood varies a little in colour and grain.{courseTerms && <> For the course in this order: {courseTerms} <Link href="/course-terms" target="_blank" className="underline">Course terms and refund policy</Link></>}</span>
    </label>
    {showError && !accepted && <p id="terms-error" className="text-sm text-red-800" role="alert">Please read and accept the terms before you continue.</p>}
  </section>;
}
