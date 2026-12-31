"use client";

import Script from "next/script";
import { useState } from "react";
import { PayPalButton } from "@/components/commerce/PayPalButton";
import { PortalBanner, PortalButton } from "@/components/student/PortalUI";
import { formatEUR, LESSON_TERMS, type LESSON_PACKS, LIVE_LESSON, PACK_TERMS } from "@/lib/coursePricing";

type Method = "paypal" | "upi";
const ONLY_UPI = { display: { blocks: { choice: { name: "UPI", instruments: [{ method: "upi" }] } }, sequence: ["block.choice"], preferences: { show_default_blocks: false } } };

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const answer = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(answer.error || "This did not work. Please try again.");
  return answer;
}

/** Pays one agreed lesson or a package: PayPal in euros, or UPI in rupees from India. */
export function LessonPayment({ lessonId, pack, inIndia, onPaid }: { lessonId?: string; pack?: (typeof LESSON_PACKS)[number]; inIndia: boolean; onPaid: () => void }) {
  const { priceEUR, priceINR } = pack ?? LIVE_LESSON;
  const what = pack ? { packId: pack.id } : { lessonId };
  const [method, setMethod] = useState<Method>(inIndia ? "upi" : "paypal");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const rupees = `₹${priceINR.toLocaleString("en-IN")}`;
  const methods: [Method, string, string][] = [...(inIndia ? [["upi", "UPI", rupees] as [Method, string, string]] : []), ["paypal", "PayPal", formatEUR(priceEUR)]];

  const payByUpi = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!window.Razorpay) throw new Error("The payment is still loading. Please try again in a moment.");
      const { consentId } = await post<{ consentId: string }>("/api/checkout/live-lesson", { ...what, paymentMethod: "upi", accepted });
      const order = await post<{ id: string; amount: number; currency: string; keyId?: string }>("/api/checkout/razorpay", { consentId });
      const razorpay = new window.Razorpay({
        key: order.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
        amount: order.amount,
        currency: order.currency,
        name: "JustPrem",
        description: pack ? `${pack.lessons} private lessons` : "Private lesson with your teacher",
        order_id: order.id,
        config: ONLY_UPI,
        theme: { color: "#2c1810" },
        handler: async (answer: { razorpay_payment_id: string; razorpay_signature: string }) => {
          setBusy(true);
          try {
            await post("/api/checkout/razorpay/verify", { orderId: order.id, consentId, paymentId: answer.razorpay_payment_id, signature: answer.razorpay_signature });
            onPaid();
          } catch {
            setError(`We are still confirming your payment. Please do not pay again. If you hear nothing within a day, write to us with this number: ${answer.razorpay_payment_id}`);
          } finally {
            setBusy(false);
          }
        },
      });
      razorpay.on("payment.failed", () => setError("The payment did not go through. Please try again."));
      razorpay.open();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "This did not work. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 max-w-xl space-y-4">
      {inIndia && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />}
      {methods.length > 1 && (
        <fieldset className="grid gap-2.5 sm:grid-cols-2">
          <legend className="sr-only">Payment method</legend>
          {methods.map(([id, label, amount]) => (
            <label key={id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-4 text-base text-[var(--jp-ink)] ${method === id ? "border-[var(--jp-accent)] bg-[var(--jp-surface-soft)]" : "border-[var(--jp-border)]"}`}>
              <input type="radio" name={`method-${pack?.id ?? lessonId}`} checked={method === id} onChange={() => { setMethod(id); setError(""); }} className="accent-[var(--jp-accent)]" />
              <span className="flex-1">{label}</span><strong className="font-medium">{amount}</strong>
            </label>
          ))}
        </fieldset>
      )}
      <label className="flex cursor-pointer items-start gap-3 text-base leading-7 text-[var(--jp-ink)]">
        <input type="checkbox" checked={accepted} onChange={(event) => { setAccepted(event.target.checked); setError(""); }} className="mt-1.5 h-5 w-5 shrink-0 accent-[var(--jp-accent)]" />
        <span><span>{pack ? PACK_TERMS : LESSON_TERMS}</span> <a href="/course-terms" target="_blank" className="underline underline-offset-4">Read the terms</a></span>
      </label>
      {method === "upi" ? (
        <PortalButton disabled={busy || !accepted} onClick={() => void payByUpi()}>{busy ? "One moment…" : `Pay ${rupees}`}</PortalButton>
      ) : (
        <PayPalButton
          items={[]}
          prepareUrl="/api/checkout/live-lesson"
          consentInput={{ ...what, paymentMethod: "paypal" }}
          termsAccepted={accepted}
          validateCheckout={() => true}
          onSuccess={async () => { setBusy(false); onPaid(); }}
          onProcessingChange={setBusy}
        />
      )}
      {method === "paypal" && !accepted && <p className="text-sm text-[var(--jp-muted)]">Please tick the box first, then press PayPal.</p>}
      {error && <PortalBanner tone="danger">{error}</PortalBanner>}
    </div>
  );
}
