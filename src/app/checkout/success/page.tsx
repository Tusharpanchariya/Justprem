"use client";

import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useCart } from "@/lib/context/CartContext";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { OpeningDay } from "@/components/course/OpeningNote";
import { useLivePrices } from "@/hooks/useLivePrices";
import { BOOK_ID, formatEUR, isCourseProduct, isLevel2, LEVEL_1_ID, LEVEL_2_RECORDED_ID, level2IsLive } from "@/lib/coursePricing";
import { wiseLinkFor } from "@/lib/wiseLinks";
import { courseHome } from "@/lib/academy/courseHome";

import { Suspense } from "react";

function CheckoutSuccessContent() {
  const { clearCart } = useCart();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [consentId, setConsentId] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState<boolean | null>(null);
  /** An order that is paid after the harmonium has arrived. */
  const payLater = searchParams.get("later") === "1";
  const [resendState, setResendState] = useState<{
    loading: boolean;
    message?: string;
    error?: string;
  }>({ loading: false });

  useEffect(() => {
    const id = searchParams.get("payment_id");
    const method = searchParams.get("method");
    const consent = searchParams.get("consent_id") || (method === "wise" ? id : null);
    const emailParam = searchParams.get("email_sent");

    if (id) {
      setPaymentId(id);
      if (method) setPaymentMethod(method);
      if (consent) setConsentId(consent);
      if (emailParam === "1") setEmailSent(true);
      else if (emailParam === "0") setEmailSent(false);
      clearCart();
      setStatus("success");
    } else {
      setStatus("error");
    }
  }, [searchParams, clearCart]);

  // "1" is how links from before Level 2 named the first course.
  const courseId = searchParams.get("course") === "1" ? LEVEL_1_ID : searchParams.get("course");
  // Only our own links are ever shown here, and only for the amount they ask for.
  const { open: languages } = useLanguage();
  const total = Number(searchParams.get("total"));
  /** What the buyer writes on the bank transfer, such as JP-1A2B3C4D. */
  const orderCode = paymentMethod === "wise" ? searchParams.get("order")?.match(/^JP-[0-9A-F]{8}$/)?.[0] : undefined;
  const wiseLink = paymentMethod === "wise" && courseId && searchParams.get("more") !== "1" ? wiseLinkFor([{ id: courseId, quantity: 1 }], total) : null;
  const paidCourse = paymentMethod !== "wise" && courseId && isCourseProduct(courseId) ? courseId : null;
  // The email belongs to an account from before, so its link goes to the inbox.
  const byEmail = searchParams.get("by_email") === "1";
  const courseOnly = Boolean(paidCourse) && searchParams.get("more") !== "1";
  const gift = searchParams.get("gift");
  const { now } = useLivePrices();
  /** Level 2 can be paid before the day it goes live. */
  const early = Boolean(courseId) && isLevel2(courseId!) && !level2IsLive(now);
  /** A course that waits for a bank transfer: there is nothing to ship. */
  const reservedCourse = languages && paymentMethod === "wise" && !payLater && courseId && isCourseProduct(courseId) && searchParams.get("more") !== "1";

  const invoiceDownloadUrl =
    consentId && paymentId
      ? `/api/checkout/invoice?consent_id=${encodeURIComponent(consentId)}&payment_id=${encodeURIComponent(paymentId)}${paymentMethod ? `&method=${encodeURIComponent(paymentMethod)}` : ""}`
      : null;

  const handleResendInvoice = async () => {
    if (!consentId || !paymentId) return;
    setResendState({ loading: true });
    try {
      const response = await fetch("/api/checkout/success", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          consentId,
          paymentId,
          paymentMethod: paymentMethod || "razorpay",
          forceResend: true,
        }),
      });
      const result = (await response.json()) as {
        emailSent?: boolean;
        emailError?: string;
        error?: string;
      };
      if (!response.ok || !result.emailSent) {
        setResendState({
          loading: false,
          error:
            result.emailError ||
            result.error ||
            "Email delivery could not be completed. Please download your PDF invoice directly below.",
        });
        return;
      }
      setEmailSent(true);
      setResendState({
        loading: false,
        message: "Order confirmation and PDF invoice email sent successfully.",
      });
    } catch {
      setResendState({
        loading: false,
        error: "Unable to contact the mail server right now. Please download your PDF invoice directly.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-ivory pt-40 pb-24 px-6 flex flex-col items-center text-center">
      {status === "loading" && (
        <div className="space-y-4">
          <div className="w-12 h-12 border-4 border-forest border-t-transparent rounded-full animate-spin mx-auto"></div>
          <h1 className="font-serif text-2xl text-charcoal">Processing...</h1>
        </div>
      )}

      {status === "success" && (
        <>
          <div className="w-20 h-20 bg-forest rounded-full flex items-center justify-center mb-6 mx-auto">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-ivory" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="font-serif text-4xl text-forest mb-2">{paymentMethod === "wise" ? "Order Reserved" : "Order Successful!"}</h1>
          <p className="text-charcoal/80 mb-2">Order ID: <span className="font-mono font-medium">{orderCode ?? paymentId}</span></p>
          
          {paymentMethod === 'wise' ? (
            <div className="bg-white/80 p-8 rounded-lg border border-charcoal/10 text-left max-w-lg mx-auto mb-8 shadow-sm">
              <h3 className="font-medium text-lg text-charcoal mb-4 border-b border-charcoal/10 pb-2">Wise Bank Transfer Instructions</h3>
              <p className="text-sm text-charcoal/80 mb-4">
                {payLater
                  ? "Nothing to pay now. When your harmonium has arrived, or whenever you are ready, please transfer the total to this bank account."
                  : languages
                    ? "We have not received your payment yet. Please transfer the amount below to this bank account."
                    : "Payment has not been received yet. Please transfer the total shown in your checkout to the following bank account."}{" "}
                {languages ? <strong>Please write your Order ID in the reference.</strong> : <>Include your <strong>Order ID</strong> in the reference.</>}
              </p>
              {wiseLink && (
                <div className="mb-6">
                  <a href={wiseLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center bg-forest px-6 text-xs uppercase tracking-[.18em] text-ivory hover:bg-forest/90">Pay {languages ? formatEUR(total) : `€${searchParams.get("total")}`} with Wise</a>
                  <p className="mt-4 text-sm text-charcoal/80">Or transfer it to this account:</p>
                </div>
              )}
              <div className="space-y-3 text-sm text-charcoal mb-6">
                {languages && total > 0 && <div className="grid grid-cols-2"><span className="text-charcoal/60">Amount:</span> <span className="font-medium" data-no-translate>{formatEUR(total)}</span></div>}
                <div className="grid grid-cols-2"><span className="text-charcoal/60">Account Name:</span> <span className="font-medium">vitthal prem travels llp</span></div>
                <div className="grid grid-cols-2"><span className="text-charcoal/60">IBAN:</span> <span className="font-medium font-mono">BE75 9059 5938 2951</span></div>
                <div className="grid grid-cols-2"><span className="text-charcoal/60">Swift/BIC:</span> <span className="font-medium font-mono">TRWIBEB1XXX</span></div>
                <div className="grid grid-cols-2"><span className="text-charcoal/60">Bank Address:</span> <span className="font-medium">Wise, Rue du Trône 100, Brussels, 1050, Belgium</span></div>
              </div>
              <p className="text-xs text-charcoal/60 italic">
                {payLater ? "We start preparing your harmonium now. An email tells you everything about our collaboration." : reservedCourse
                    ? early ? "Your place is yours when the transfer arrives, and we tell you by email. An international transfer can take 1 to 2 business days." : "Your course opens when the transfer arrives, and we tell you by email. An international transfer can take 1 to 2 business days."
                    : "Your order will not ship until we receive the funds. It may take 1-2 business days for international transfers to clear."}
              </p>
            </div>
          ) : (
            <p className="text-charcoal/80 mb-6 max-w-lg mx-auto">
              Thank you for your purchase. Your payment has been securely processed.
              {paymentMethod === "loves" ? "" : emailSent === false
                ? " You can download your PDF invoice directly below while we finalize email delivery."
                : " You will receive an email confirmation shortly with your PDF invoice attached."}
            </p>
          )}

          {paidCourse && (
            <p className="mb-6 max-w-lg text-base leading-7 text-charcoal">
              {gift === "harmonium" && "Level 1 of Sound of Devotion is our gift with your harmonium. "}
              {gift === "level2" && "Level 1 of Sound of Devotion is our gift with Level 2. "}
              {byEmail && "We have sent you an email with a link that opens it with one tap. You can also sign in with the email of this order."}
            </p>
          )}

          {early && <OpeningDay courseId={paymentMethod === "wise" ? LEVEL_2_RECORDED_ID : courseId!} className="mb-6 max-w-lg text-lg text-forest" />}

          {emailSent === false && (
            <div className="max-w-lg mx-auto mb-6 p-4 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-sm text-left">
              Confirmation email could not be delivered immediately. Your order is safely recorded — please download your PDF invoice directly below or try resending.
            </div>
          )}

          {resendState.message && (
            <div className="max-w-lg mx-auto mb-6 p-3 rounded-md border border-forest/30 bg-forest/5 text-forest text-sm">
              {resendState.message}
            </div>
          )}
          {resendState.error && (
            <div className="max-w-lg mx-auto mb-6 p-3 rounded-md border border-red-200 bg-red-50 text-red-700 text-sm">
              {resendState.error}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-4">
            {paidCourse && (
              <a
                href={courseHome(paidCourse)}
                className="px-8 py-4 bg-[#8e5239] text-ivory uppercase tracking-widest text-xs hover:bg-forest transition-colors"
              >
                {paidCourse === LEVEL_1_ID ? "Open my first lesson" : paidCourse === BOOK_ID ? "Open my book" : "Open my courses"}
              </a>
            )}
            {!courseOnly && paymentMethod !== "loves" && invoiceDownloadUrl && (
              <a
                href={invoiceDownloadUrl}
                className="px-8 py-4 bg-forest text-ivory uppercase tracking-widest text-xs hover:bg-forest/90 transition-colors"
              >
                Download PDF Invoice
              </a>
            )}
            {!courseOnly && paymentMethod !== "loves" && consentId && paymentId && (
              <button
                type="button"
                onClick={handleResendInvoice}
                disabled={resendState.loading}
                className="px-8 py-4 border border-charcoal/30 text-charcoal uppercase tracking-widest text-xs hover:bg-charcoal/5 transition-colors disabled:opacity-50"
              >
                {resendState.loading ? "Sending Email..." : "Resend Invoice Email"}
              </button>
            )}
            {!courseOnly && <a href="/" className="px-8 py-4 border border-forest text-forest uppercase tracking-widest text-xs hover:bg-forest/5 transition-colors">
              Return Home
            </a>}
          </div>
          {courseOnly && paymentMethod !== "loves" && invoiceDownloadUrl && (
            <a href={invoiceDownloadUrl} className="mt-6 inline-flex min-h-11 items-center text-sm text-charcoal/70 underline underline-offset-4 hover:text-charcoal">
              Download your invoice (PDF)
            </a>
          )}
        </>
      )}

      {status === "error" && (
        <>
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6 mx-auto">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h1 className="font-serif text-4xl text-red-600 mb-6">Invalid Payment</h1>
          <p className="text-charcoal/80 mb-8 max-w-lg">
            We could not verify your payment.
          </p>
          <a href="/checkout" className="px-8 py-4 bg-forest text-ivory uppercase tracking-widest text-xs">
            Return to Checkout
          </a>
        </>
      )}
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ivory pt-40 pb-24 px-6 flex flex-col items-center text-center"><div className="w-12 h-12 border-4 border-forest border-t-transparent rounded-full animate-spin mx-auto"></div></div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
