import { HarmoniumPriceTable } from "@/components/commerce/HarmoniumPrices";
import { PolicyText } from "@/components/commerce/PolicyText";
import { europeanWithdrawalPolicy, HARMONIUM_POLICY_VERSION, POLICY_INTRO, purchasePolicies, ukWithdrawalPolicy } from "@/lib/harmoniumPurchasePolicies";

export const metadata = { title: "Harmonium Shipping, Returns & Terms | JustPrem", description: "Shipping times, customs, returns, refunds and warranty for JustPrem harmoniums." };

export default function HarmoniumPurchaseTermsPage() {
  return <main className="min-h-screen bg-ivory px-6 pb-24 pt-32 text-charcoal"><article className="mx-auto max-w-3xl">
    <p className="text-xs uppercase tracking-[0.2em] text-saffron">JustPrem Harmoniums · VITTHAL PREM TRAVELS LLP</p>
    <h1 className="mt-4 font-serif text-4xl">Harmonium Shipping, Returns &amp; Terms</h1>
    <div id="terms" className="mt-5 scroll-mt-28 space-y-4 leading-7 text-charcoal/80"><PolicyText text={POLICY_INTRO} /></div>
    <div className="mt-10 space-y-10">{[...purchasePolicies, europeanWithdrawalPolicy, ukWithdrawalPolicy].map((policy) => <section key={policy.id} id={policy.id} className="scroll-mt-28 border-t border-charcoal/15 pt-6">
      <h2 className="font-serif text-2xl">{policy.title}</h2><div className="mt-4 space-y-4 text-sm leading-7 text-charcoal/80">{policy.id === "price" && <HarmoniumPriceTable />}<PolicyText text={policy.text} /></div>
    </section>)}</div>
    <p className="mt-12 text-xs text-charcoal/65">Version {HARMONIUM_POLICY_VERSION}</p>
  </article></main>;
}
