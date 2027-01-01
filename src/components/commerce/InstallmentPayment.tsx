"use client";

import Script from "next/script";
import { useState } from "react";
import { PayPalButton } from "@/components/commerce/PayPalButton";
import { UpiSteps } from "@/components/commerce/UpiSteps";
import { EURO_METHODS, formatMoney } from "@/lib/academy/courseCheckout";
import { installmentDay, installmentDue } from "@/lib/installments";

type Method = "razorpay" | "paypal" | "wise" | "upi";
type Props = {
  orderId: string;
  course: string;
  amounts: number[];
  currency: string;
  startedAt: string;
  paid: number[];
  waiting: number[];
  next: { part: number; amount: number } | null;
};

const METHODS: [Method, string, string][] = [
  ["razorpay", "Card", "Secure payment by Razorpay"],
  ["paypal", "PayPal", "With your PayPal account"],
  ["wise", "Bank transfer (Wise)", "We confirm it as soon as the money arrives"],
];

const ONLY_UPI = { display: { blocks: { choice: { name: "UPI", instruments: [{ method: "upi" }] } }, sequence: ["block.choice"], preferences: { show_default_blocks: false } } };
const UPI: typeof METHODS = [["upi", "UPI", "From any UPI app"]];

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(answer.error || "This did not work. Please try again.");
  return answer;
}

/** The later installments of a course, one at a time. */
export function InstallmentPayment({ orderId, course, amounts, currency, startedAt, paid, waiting, next }: Props) {
  const [method, setMethod] = useState<Method>(currency === "INR" ? "upi" : EURO_METHODS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paidNow, setPaidNow] = useState(false);
  const [transfer, setTransfer] = useState("");
  const [upi, setUpi] = useState<{ consentId: string; upiTo: string; code: string }>();
  const [upiSent, setUpiSent] = useState(false);

  const donePart = paidNow && next ? next.part : 0;
  const isPaid = (part: number) => paid.includes(part) || part === donePart;
  const allPaid = amounts.every((_, index) => isPaid(index + 1));
  const onItsWay = Boolean(next && waiting.includes(next.part));

  const pay = async () => {
    if (!next || busy) return;
    setBusy(true);
    setError("");
    try {
      if (method === "razorpay" && !window.Razorpay) throw new Error("The card payment is still loading. Please try again in a moment.");
      const { consentId, upiTo, code } = await post<{ consentId: string; upiTo?: string; code?: string }>("/api/checkout/installment", { orderId, part: next.part, paymentMethod: method });
      if (upiTo && code) {
        setUpi({ consentId, upiTo, code });
        return;
      }
      if (method === "wise") {
        await post("/api/checkout/wise", { consentId });
        setTransfer(consentId);
        return;
      }
      const order = await post<{ id: string; amount: number; currency: string; keyId?: string }>("/api/checkout/razorpay", { consentId });
      const razorpay = new window.Razorpay({
        key: order.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
        amount: order.amount,
        currency: order.currency,
        name: "JustPrem",
        description: `${course}, installment ${next.part} of ${amounts.length}`,
        order_id: order.id,
        ...(method === "upi" ? { config: ONLY_UPI } : {}),
        theme: { color: "#2c1810" },
        handler: async (answer: { razorpay_payment_id: string; razorpay_signature: string }) => {
          setBusy(true);
          try {
            await post("/api/checkout/razorpay/verify", { orderId: order.id, consentId, paymentId: answer.razorpay_payment_id, signature: answer.razorpay_signature });
            setPaidNow(true);
          } catch {
            setError(`We are still confirming your payment. Please do not pay again. If you hear nothing within a day, write to us with this number: ${answer.razorpay_payment_id}`);
          } finally {
            setBusy(false);
          }
        },
      });
      razorpay.on("payment.failed", () => setError("The payment did not go through. Please try again or choose another way."));
      razorpay.open();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const reportUpi = async () => {
    if (!upi || busy) return;
    setBusy(true);
    setError("");
    try {
      await post("/api/checkout/wise", { consentId: upi.consentId, reported: true });
      setUpiSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[75vh] bg-ivory px-6 pb-24 pt-32 text-charcoal md:pt-40">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="mx-auto max-w-xl">
        <p className="text-[11px] uppercase tracking-[.2em] text-[#ad684d]">{course}</p>
        <h1 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">{allPaid ? "Everything is paid. Thank you." : paidNow ? "Thank you. Your payment has arrived." : "Your installments"}</h1>

        <ol className="mt-8 divide-y divide-charcoal/15 border-y border-charcoal/15">
          {amounts.map((amount, index) => {
            const part = index + 1;
            return (
              <li key={part} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-4">
                <span>{part}. {installmentDay(installmentDue(startedAt, part))}</span>
                <span className="flex items-center gap-4"><strong className="font-medium">{formatMoney(amount, currency)}</strong><span className={`min-w-20 text-right text-sm ${isPaid(part) ? "text-[#1b4648]" : "text-charcoal/65"}`}>{isPaid(part) ? "Paid ✓" : waiting.includes(part) ? "On its way" : "Open"}</span></span>
              </li>
            );
          })}
        </ol>

        {paidNow && !allPaid && <p className="mt-6 leading-7">We send you an email with the link before the next date.</p>}
        {allPaid && <a href="/student" className="mt-8 inline-flex min-h-12 items-center bg-[#1b4648] px-7 text-xs uppercase tracking-[.18em] text-ivory hover:bg-forest">Open my courses</a>}

        {transfer && next && (
          <div role="status" className="mt-8 border border-[#1b4648]/40 bg-[#f4efe5] p-6 leading-7">
            <h2 className="font-serif text-2xl">Please transfer {formatMoney(next.amount, currency)}</h2>
            <p className="mt-3">Account: vitthal prem travels llp<br />IBAN: BE75 9059 5938 2951<br />BIC: TRWIBEB1XXX</p>
            <p className="mt-3">Write this number in the message:<br /><strong className="break-all font-medium">{transfer}</strong></p>
            <p className="mt-3 text-sm text-charcoal/75">These details are in your email too. We confirm the payment as soon as the money arrives.</p>
          </div>
        )}

        {upi && next && (
          <div role="status" className="mt-8 space-y-3 border border-[#1b4648]/40 bg-[#f4efe5] p-6 leading-7">
            {upiSent ? <p>Thank you. We confirm your payment as soon as we see the money, so please do not pay again.</p> : <>
              <UpiSteps upiTo={upi.upiTo} amount={next.amount} code={upi.code} />
              <p>Then come back and press “I have paid”.</p>
              <button type="button" onClick={() => void reportUpi()} disabled={busy} className="min-h-14 w-full cursor-pointer bg-forest px-6 text-xs uppercase tracking-[.18em] text-ivory hover:bg-forest/90 disabled:cursor-wait disabled:opacity-50">{busy ? "One moment…" : "I have paid"}</button>
            </>}
          </div>
        )}

        {next && !paidNow && !transfer && !upi && (
          <section className="mt-10">
            <h2 className="font-serif text-2xl">Pay installment {next.part} of {amounts.length}: {formatMoney(next.amount, currency)}</h2>
            {onItsWay && <p className="mt-3 border-l-2 border-[#ad684d] pl-4 leading-7">You chose a bank transfer for this installment. If you have sent it already, there is nothing else to do.</p>}
            <div className="mt-5 space-y-3">
              {(currency === "INR" ? UPI : METHODS.filter(([id]) => EURO_METHODS.includes(id))).map(([id, label, hint]) => (
                <label key={id} className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 ${method === id ? "border-forest bg-forest/5" : "border-charcoal/20 hover:border-charcoal/40"}`}>
                  <input type="radio" name="method" checked={method === id} onChange={() => { setMethod(id); setError(""); }} className="accent-forest" />
                  <span><span className="block font-medium">{label}</span><span className="text-sm text-charcoal/65">{hint}</span></span>
                </label>
              ))}
            </div>
            <div className="mt-6">
              {method === "paypal" ? (
                <PayPalButton
                  items={[]}
                  prepareUrl="/api/checkout/installment"
                  consentInput={{ orderId, part: next.part, paymentMethod: "paypal" }}
                  termsAccepted
                  validateCheckout={() => true}
                  onSuccess={async () => { setPaidNow(true); setBusy(false); }}
                  onProcessingChange={setBusy}
                />
              ) : (
                <button type="button" onClick={() => void pay()} disabled={busy} className="min-h-14 w-full cursor-pointer bg-forest px-6 text-xs uppercase tracking-[.18em] text-ivory hover:bg-forest/90 disabled:cursor-wait disabled:opacity-50">
                  {busy ? "One moment…" : method === "wise" ? "Show me the bank details" : `Pay ${formatMoney(next.amount, currency)}`}
                </button>
              )}
            </div>
          </section>
        )}
        {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800">{error}</p>}
      </div>
    </main>
  );
}
