"use client";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { CheckoutVoices } from "@/components/course/VoiceOffer";
import { courseHome } from "@/lib/academy/courseHome";

import { shippingLine } from "@/lib/shippingTime";
import { useCart } from "@/lib/context/CartContext";
import { useEffect, useMemo, useRef, useState } from "react";
import { GiftRow } from "@/components/commerce/BundleGifts";
import { level1Gift, LEVEL_1_WITH_COUPON_EUR, linesToPay, withCouponPrice } from "@/lib/bundles";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { PayPalButton, type OpenedPayment } from "@/components/commerce/PayPalButton";
import { getDialCode, LocationFields, PhoneCountryField } from "@/components/commerce/LocationFields";
import Link from "next/link";
import { CourseOfferNote } from "@/components/course/CoursePrice";
import { useCoursePrice, useLivePrices } from "@/hooks/useLivePrices";
import { getCoursePrice } from "@/lib/livePrices";
import { CARD_PAYMENTS_ENABLED, courseQuote, EURO_METHODS, displayPrice, formatMoney, hasRupeePrice, DIGITAL_POLICY_VERSION, digitalTerms, paymentDefaults, transferCode, type CourseMethod } from "@/lib/academy/courseCheckout";
import { OpeningDay } from "@/components/course/OpeningNote";
import { getHarmoniumImageUrl } from "@/lib/media/harmoniumImages";
import { COURSES, LEVEL_1_ID, formatEUR, isCourseProduct, isLevel2, PAYPAL_COURSE_FEE_PERCENT } from "@/lib/coursePricing";
import { courseWiseUrl, wiseLinkFor } from "@/lib/wiseLinks";
import { hasInstallments, INSTALLMENT_CHOICES, installmentDay, installmentDue, installmentsOf, installmentTerms, rupeeInstallmentsOf } from "@/lib/installments";
import { visitFromIndia, visitSource } from "@/lib/visitSource";
import { COLLABORATION_REFERRAL, getDeliveryFee, getPayPalFee, type OrderDiscount } from "@/lib/pricing";
import { UpiSteps } from "@/components/commerce/UpiSteps";
import { LovesLine } from "@/components/commerce/LovesLine";
import { PurchaseTermsAgreement } from "@/components/commerce/PurchaseTermsAgreement";
import { HARMONIUM_POLICY_VERSION } from "@/lib/harmoniumPurchasePolicies";

type RazorpayPaymentResponse = {
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayFailureResponse = { error: unknown };
type RazorpayInstance = {
  on: (event: "payment.failed", handler: (response: RazorpayFailureResponse) => void) => void;
  open: () => void;
};
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

declare global {
  interface Window {
    Razorpay: RazorpayConstructor;
  }
}

export default function CheckoutPage() {
  const { open: languages } = useLanguage();
  const { plainItems, clearCart, removeItem, addItem, setIsCartOpen } = useCart();
  const [appliedCoupon, setAppliedCoupon] = useState<OrderDiscount | null>(null);
  // A code or loves take the place of the gift that comes with a harmonium.
  const reduced = Boolean(appliedCoupon);
  const items = useMemo(() => withCouponPrice(linesToPay(plainItems, reduced), appliedCoupon?.kind), [plainItems, reduced, appliedCoupon?.kind]);
  const cartTotal = items.reduce((total, item) => total + item.priceEUR * item.quantity, 0);
  const gift = level1Gift(items, reduced);
  const withoutGift = reduced && level1Gift(plainItems, false) === "harmonium";
  const addLevel1 = () => {
    const { id, slug, orderName } = COURSES[LEVEL_1_ID];
    addItem({ id, slug, name: orderName, priceEUR: LEVEL_1_WITH_COUPON_EUR, image: getHarmoniumImageUrl("mainpage.JPG") });
    setIsCartOpen(false);
  };
  const [isProcessing, setIsProcessing] = useState(false);
  const [chosenMethod,setPaymentMethod]=useState<CourseMethod>();
  const [settings,configure]=useState({ ...paymentDefaults, upiByHand: false });
  const [transfer,reserve]=useState<{fingerprint:string;consentId:string;order:string;upiTo?:string}>();
  const [openedLesson,showLesson]=useState<string>();
  /** 0: all at once. */
  const [inParts, setInParts] = useState(0);
  const [pendingAccess, setPendingAccess] = useState<"" | "paid" | "wise">("");
  // The thank-you replaces the long form, so it has to come into view.
  useEffect(() => { if (openedLesson || pendingAccess) window.scrollTo({ top: 0, behavior: "instant" }); }, [openedLesson, pendingAccess]);
  useEffect(()=>{fetch("/api/checkout/course-settings").then(r=>r.ok?r.json():null).then(data=>{if(data)configure(data)}).catch(()=>{});},[]);
  const router = useRouter();
  const { prices, now } = useLivePrices();
  const { offerActive } = useCoursePrice(items.find((item) => isCourseProduct(item.id))?.id ?? LEVEL_1_ID);
  const courseIds = items.map((item) => item.id).filter(isCourseProduct);
  const courseKey = courseIds.join(",");
  const hasCourse = courseIds.length > 0;
  const courseOnly = hasCourse && courseIds.length === items.length;
  const courseFlag = hasCourse ? `&course=${encodeURIComponent(courseIds[0])}${courseOnly ? "" : "&more=1"}` : "";
  const giftFlag = gift ? `&gift=${gift}` : "";

  // Form States
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [country, setCountry] = useState(() => (visitFromIndia() ? "India" : ""));
  const [countryCode, setCountryCode] = useState(() => (visitFromIndia() ? "IN" : ""));
  const [postalCode, setPostalCode] = useState("");
  const [typedReferral, setReferralCode] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const collaboration = Boolean(appliedCoupon?.collaboration);
  const referralCode = collaboration ? COLLABORATION_REFERRAL : typedReferral;
  const [signedIn, setSignedIn] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [acceptedFingerprint, setAcceptedFingerprint] = useState("");
  const [termsError, setTermsError] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const checkoutFormRef = useRef<HTMLFormElement>(null);
  const fullPhone = `${getDialCode(phoneCountryCode)}${phone.replace(/[^0-9]/g, "")}`;
  const previousFingerprint = useRef("");
  const deliveryFee = getDeliveryFee(items);
  const foundation=courseOnly&&items.length===1&&courseKey===LEVEL_1_ID;
  // Level 1 and Level 2 have a price in rupees, for a visitor in India who pays by UPI. The server checks both again.
  const upiINR=prices.upiINR;
  const indian=Boolean(upiINR)&&courseOnly&&items.length===1&&hasRupeePrice(courseKey)&&countryCode==="IN";
  const paymentMethod=chosenMethod==="upi"&&!indian?EURO_METHODS[0]:chosenMethod??(indian?"upi":EURO_METHODS[0]);
  const quoteFor=(method:string)=>courseQuote({...settings,upiINR:upiINR??settings.upiINR},method,cartTotal,appliedCoupon?.discount??0,offerActive,courseKey);
  const byUpi=paymentMethod==="upi";
  /** The buyer sends the money to our UPI ID, and the team confirms it. */
  const upiByHand=byUpi&&settings.upiByHand;
  const quote=foundation||byUpi?quoteFor(paymentMethod):null;
  const currency=quote?.currency??"EUR";
  const methods:CourseMethod[]=indian?["upi",...EURO_METHODS]:EURO_METHODS;
  const labels={razorpay:"Card · by Razorpay",upi:settings.upiByHand?"UPI · for India":"UPI · for India, by Razorpay",wise:"Wise",paypal:"PayPal"};
  // Level 2 on its own can be paid in parts. The buyer chooses the number of parts.
  const canSplit = courseOnly && items.length === 1 && hasInstallments(courseKey);
  const partsFor = (count: number) => (byUpi && upiINR ? rupeeInstallmentsOf(upiINR, courseKey, offerActive, count) : installmentsOf(getCoursePrice(courseKey, prices, now).priceEUR, count));
  const splitting = canSplit && inParts > 0 && !appliedCoupon;
  const parts = splitting ? partsFor(inParts) : [];
  const paypalFee = getPayPalFee(items, appliedCoupon, paymentMethod);
  const payPalExtra = getPayPalFee(items, appliedCoupon, "paypal");
  const orderTotal = splitting ? parts[0] : quote?.total ?? Math.max(0, cartTotal + deliveryFee - (appliedCoupon?.discount || 0)) + paypalFee;
  // A free code opens the course at once; loves can also pay a whole order.
  const freeByCode = courseOnly && items.length === 1 && appliedCoupon?.kind === "code" && orderTotal === 0;
  const paidByLoves = appliedCoupon?.kind === "loves" && orderTotal === 0;
  const nothingToPay = freeByCode || paidByLoves;
  const checkoutFingerprint = JSON.stringify([items.map(({ id, quantity }) => [id, quantity]), paymentMethod, splitting ? parts.length : 0, currency, orderTotal, appliedCoupon?.code, appliedCoupon?.loves, referralCode.trim(), email, name, fullPhone, address, city, region, country, countryCode, postalCode]);
  /** Null when no link asks for exactly this amount, for example with a discount code. */
  const wiseUrl=courseWiseUrl(items,orderTotal,settings.wiseUrl,getCoursePrice(LEVEL_1_ID,prices,now).offerPriceEUR);
  const wiseOrder=transfer?.fingerprint===checkoutFingerprint?transfer:null;
  const termsAreCurrent = termsAccepted && acceptedFingerprint === checkoutFingerprint;
  const consentInput = { accepted: termsAreCurrent, policyVersion: courseOnly?DIGITAL_POLICY_VERSION:HARMONIUM_POLICY_VERSION, shownCurrency:paidByLoves ? 'EUR' : currency, countryCode, country, email, name, phone: courseOnly?"":fullPhone, address, city, region, postalCode, referralCode: referralCode.trim(), paymentMethod: paidByLoves ? "loves" : paymentMethod, shownTotal: orderTotal, ...(splitting ? { installments: parts.length } : {}), loves: appliedCoupon?.loves };
  useEffect(() => {
    if (previousFingerprint.current && previousFingerprint.current !== checkoutFingerprint) {
      setTermsAccepted(false);
      setAcceptedFingerprint("");
      setTermsError(false);
    }
    previousFingerprint.current = checkoutFingerprint;
  }, [checkoutFingerprint]);
  // Nobody has to sign in before paying. Whoever is signed in buys for their own account.
  useEffect(() => {
    if (!hasCourse) return;
    let active = true;
    void (async () => {
      try {
        const ids = courseKey.split(",");
        for (const id of ids) {
          const response = await fetch(`/api/courses/${id}/enroll-intent`, { method: "POST", cache: "no-store" });
          const data = (await response.json()) as { alreadyEnrolled?: boolean; error?: string; student?: { email: string; fullName: string } | null };
          if (!active) return;
          // Already theirs: take it out of the cart, never charge twice.
          if (data.alreadyEnrolled) { removeItem(id); if (courseOnly && ids.length === 1) router.replace("/student"); return; }
          if (!response.ok) { setCheckoutError(data.error || "Could not check your course. Please reload the page."); return; }
          if (!data.student) return;
          setSignedIn(true);
          setEmail(data.student.email);
          setName((current) => current || data.student!.fullName);
        }
      } catch { if (active) setCheckoutError("There is no connection. Please reload the page."); }
    })();
    return () => { active = false; };
  }, [hasCourse, courseKey, courseOnly, removeItem, router]);
  const cartKey = plainItems.map(({ id, quantity }) => `${id}x${quantity}`).join();
  /** The cart that the discount on the screen was counted for. */
  const countedCart = useRef("");
  const applyCoupon = async (typed = couponInput) => {
    setCouponError("");
    countedCart.current = cartKey;
    try {
      const response = await fetch("/api/coupon", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: typed, email, items: plainItems.map(({ id, quantity }) => ({ id, quantity })) }) });
      const result = (await response.json()) as { coupon?: OrderDiscount; error?: string };
      if (!response.ok || !result.coupon) { setAppliedCoupon(null); setCouponError(result.error || "That coupon code is not valid."); return; }
      setAppliedCoupon(result.coupon); setCouponInput(result.coupon.code ?? "");
    } catch { setCouponError("There is no connection. Please try again."); }
  };
  // A code can count per harmonium, so a cart changed after the code was typed is counted again.
  useEffect(() => {
    if (appliedCoupon?.kind !== "coupon" || !appliedCoupon.code || !cartKey || countedCart.current === cartKey) return;
    const { code } = appliedCoupon;
    queueMicrotask(() => void applyCoupon(code));
  });
  // A visitor in India starts with India and the price in rupees, as the course page showed it.
  const countryGuessed = useRef(false);
  useEffect(() => {
    if (!upiINR || countryGuessed.current) return;
    countryGuessed.current = true;
    queueMicrotask(() => { setCountry((current) => current || "India"); setCountryCode((current) => current || "IN"); });
  }, [upiINR]);
  // From "Pay in installments" on the course page.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("plan") === "installments") queueMicrotask(() => setInParts(INSTALLMENT_CHOICES[0]));
  }, []);
  // From "I have a code": the code is in the address already.
  const codeFromAddress = useRef(false);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code || codeFromAddress.current || !items.length) return;
    codeFromAddress.current = true;
    queueMicrotask(() => { setCouponInput(code); void applyCoupon(code); });
  });
  /** After paying: a new student goes straight to the first lesson, everyone else to the thank-you page. */
  const finish = async (paymentId: string, consentId: string, method: string, opened: OpenedPayment) => {
    if (foundation && !opened.courseId) {
      setPendingAccess(method === "wise" ? "wise" : "paid");
      clearCart();
      return;
    }
    if (foundation && opened.courseId) {
      showLesson(opened.next || "/auth/login?next=" + encodeURIComponent(courseHome(opened.courseId)));
      clearCart();
      return;
    }
    let emailSent = method === "loves" || Boolean(opened.emailSent);
    if (!emailSent && !foundation) {
      try { emailSent = (await sendOrderConfirmation(paymentId, method, consentId)).emailSent; }
      catch (error) { console.error("The order email could not be sent:", error); }
    }
    clearCart();
    if (courseOnly && opened.next && emailSent) { window.location.assign(opened.next); return; }
    const course = opened.courseId ? `&course=${encodeURIComponent(opened.courseId)}${courseOnly ? "" : "&more=1"}${opened.next ? "" : "&by_email=1"}` : courseFlag;
    router.push(`/checkout/success?payment_id=${encodeURIComponent(paymentId)}&consent_id=${encodeURIComponent(consentId)}&method=${method}&email_sent=${emailSent ? "1" : "0"}${course}${giftFlag}`);
  };
  const openWithCode = async () => {
    const response = await fetch("/api/access/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: appliedCoupon?.code, name, email }) });
    const result = (await response.json()) as { next?: string; note?: string; error?: string };
    if (!response.ok) { setCheckoutError(result.error || "Your course could not be opened just now."); return; }
    clearCart();
    if (result.next) window.location.assign(result.next);
    else router.push("/auth/code?opened=1");
  };
  const sendOrderConfirmation = async (paymentId: string, method: string, consentId: string): Promise<{ emailSent: boolean }> => {
    const response = await fetch("/api/checkout/success", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consentId, paymentId, paymentMethod: method }),
    });
    const result = (await response.json()) as { emailSent?: boolean; error?: string };
    if (!response.ok) throw new Error(result.error || "We could not send your order confirmation.");
    return { emailSent: Boolean(result.emailSent) };
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (freeByCode) {
      setCheckoutError("");
      setIsProcessing(true);
      try { await openWithCode(); } catch { setCheckoutError("There is no connection. Please try again."); } finally { setIsProcessing(false); }
      return;
    }
    if (!termsAreCurrent) { setTermsError(true); return; }
    if (!checkoutFormRef.current?.reportValidity()) return;

    if (!paidByLoves && (paymentMethod === "razorpay" || (byUpi && !upiByHand)) && !window.Razorpay) {
      alert("Razorpay is still loading. Please try again in a moment.");
      return;
    }

    setCheckoutError("");
    setIsProcessing(true);

    if (paidByLoves) {
      try {
        const response = await fetch("/api/checkout/accept-terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...consentInput, utm: visitSource(), items }) });
        const accepted = (await response.json()) as { consentId?: string; error?: string };
        if (!response.ok || !accepted.consentId) { setCheckoutError(accepted.error || "We could not record your terms acceptance."); return; }
        const payment = await fetch("/api/checkout/loves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consentId: accepted.consentId }) });
        const paid = (await payment.json()) as OpenedPayment & { error?: string };
        if (!payment.ok) { setCheckoutError(paid.error || "Your loves could not be used just now."); return; }
        await finish(accepted.consentId, accepted.consentId, "loves", paid);
      } catch (error) { setCheckoutError(error instanceof Error ? error.message : "Unable to continue."); }
      finally { setIsProcessing(false); }
      return;
    }

    if((foundation&&paymentMethod==="wise")||upiByHand){
      try{
        if(!wiseOrder){
          const res=await fetch("/api/checkout/accept-terms",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...consentInput,utm:visitSource(),items,couponCode:appliedCoupon?.code})});
          const result=await res.json();
          if(!res.ok) throw Error(result.error);
          // The way to pay by UPI was changed in the panel a moment ago.
          if(!result.orderId) throw Error("Please reload the page and try again.");
          reserve({fingerprint:checkoutFingerprint,consentId:result.consentId,order:transferCode(result.orderId),upiTo:result.upiTo});
          return;
        }
        const res=await fetch("/api/checkout/wise",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({consentId:wiseOrder.consentId,reported:true})});
        const result=await res.json();
        if(!res.ok)throw Error(result.error);
        if(upiByHand){setPendingAccess("wise");clearCart();return;}
        await finish(wiseOrder.consentId,wiseOrder.consentId,"wise",result);
      }catch(e){setCheckoutError(e instanceof Error?e.message:"Please retry.");}finally{setIsProcessing(false)}
      return;
    }
    if (paymentMethod === "wise") {
      try {
        const response = await fetch("/api/checkout/accept-terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...consentInput, utm: visitSource(), items, couponCode: appliedCoupon?.code }) });
        const result = (await response.json()) as { consentId?: string; error?: string };
        if (!response.ok || !result.consentId) { setCheckoutError(result.error || "We could not record your terms acceptance."); return; }
        const reservation = await fetch("/api/checkout/wise", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ consentId: result.consentId }) });
        const reservationData = (await reservation.json()) as { code?: string; emailSent?: boolean; payLater?: boolean; error?: string };
        if (!reservation.ok) { setCheckoutError(reservationData.error || "Unable to reserve your order."); return; }
        const emailFlag = reservationData.emailSent ? "1" : "0";
        clearCart();
        router.push(`/checkout/success?payment_id=${encodeURIComponent(result.consentId)}&consent_id=${encodeURIComponent(result.consentId)}&method=wise&order=${encodeURIComponent(reservationData.code ?? "")}&email_sent=${emailFlag}${reservationData.payLater ? "&later=1" : ""}${courseFlag}${giftFlag}${languages || wiseLinkFor(items, orderTotal) ? `&total=${orderTotal}` : ""}`);
      } catch (error) { setCheckoutError(error instanceof Error ? error.message : "Unable to continue."); }
      finally { setIsProcessing(false); }
      return;
    }

    if (paymentMethod === "paypal") {
      setIsProcessing(false);
      return;
    }

    try {
      const acceptanceResponse = await fetch("/api/checkout/accept-terms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...consentInput, utm: visitSource(), items, couponCode: appliedCoupon?.code }) });
      const acceptance = (await acceptanceResponse.json()) as { consentId?: string; error?: string };
      if (!acceptanceResponse.ok || !acceptance.consentId) { setCheckoutError(acceptance.error || "We could not record your terms acceptance."); return; }
      // 1. Create order on backend
      const response = await fetch("/api/checkout/razorpay", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ consentId: acceptance.consentId }),
      });
      
      const orderData = await response.json();
      
      if (!response.ok) {
        setCheckoutError(orderData.error || "Unable to initialize Razorpay payment.");
        return;
      }

      // 2. Initialize Razorpay options
      const options = {
        key: orderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
        amount: orderData.amount,
        currency: orderData.currency,
        name: "JustPrem",
        description: courseOnly ? items.map((item) => item.name).join(", ") : "Instrument Purchase",
        order_id: orderData.id,
        ...(foundation||byUpi?{config:{display:{blocks:{choice:{name:labels[paymentMethod],instruments:[{method:paymentMethod==="upi"?"upi":"card"}]}},sequence:["block.choice"],preferences:{show_default_blocks:false}}}}:{}),
        handler: async function (response: RazorpayPaymentResponse) {
          try {
            const verificationResponse = await fetch("/api/checkout/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: orderData.id,
                consentId: acceptance.consentId,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              }),
            });
            const verification = (await verificationResponse.json()) as OpenedPayment & { error?: string };

            if (!verificationResponse.ok) {
              throw new Error(verification.error || "Razorpay could not verify your payment.");
            }

            await finish(response.razorpay_payment_id, acceptance.consentId!, "razorpay", verification);
            return;
          } catch (error) {
            console.error("Razorpay payment confirmation failed:", error);
            alert("Your payment could not be verified yet. Please contact us with your Razorpay payment ID.");
            return;
          }
        },
        prefill: {
          name: name,
          email: email,
          contact: courseOnly?undefined:fullPhone,
        },
        theme: {
          color: "#2c1810", // Forest/Wood brand color
        },
        modal: {
          ondismiss: () => setIsProcessing(false),
        },
      };

      // 3. Open Razorpay checkout modal
      const rzp1 = new window.Razorpay(options);
      
      rzp1.on("payment.failed", function (response: RazorpayFailureResponse) {
        console.error("Payment Failed", response.error);
        setCheckoutError("Payment failed. Please try again.");
      });
      
      rzp1.open();
    } catch (error) {
      console.error("Checkout Error:", error);
      setCheckoutError(error instanceof Error ? error.message : "There was an issue initializing payment. Please try again later.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePayPalSuccess = async (paymentId: string, consentId: string, opened: OpenedPayment) => {
    await finish(paymentId, consentId, "paypal", opened);
    setIsProcessing(false);
  };

  if (pendingAccess) return <main className="min-h-screen bg-ivory px-6 pt-44 text-center text-charcoal">
    <h1 className="font-serif text-3xl">{pendingAccess === "wise" ? "Thank you. We are checking your transfer." : "Thank you. Your payment is confirmed."}</h1>
    <p>{pendingAccess === "wise" ? "Your course opens as soon as the money arrives. We will email you then, so please do not pay again." : "We’re preparing your course access. Please check your email before trying again."}</p>
    <a href="mailto:connect@justprem.in" className="underline">Contact the team</a>
  </main>;
  if(openedLesson)return <main className="min-h-screen bg-ivory px-6 pt-44 text-center text-charcoal">
    <h1 className="font-serif text-4xl">Thank you. Your course is open.</h1>
    {openedLesson.startsWith("/auth/") && <p>Sign in with your checkout email to continue.</p>}
    <a className="mt-8 inline-block bg-forest px-7 py-4 text-ivory" href={openedLesson}>Open my first lesson</a>
  </main>;
  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-ivory pt-40 pb-24 px-6 flex flex-col items-center text-center">
        <h1 className="font-serif text-3xl text-charcoal mb-4">Your Cart is Empty</h1>
        <p className="text-charcoal/60 mb-8">Please add a harmonium to begin your journey.</p>
        <Link href="/harmoniums" className="px-8 py-4 bg-forest text-ivory uppercase tracking-widest text-xs">
          Explore Harmoniums
        </Link>
      </div>
    );
  }

  const nameField = <input required minLength={2} type="text" autoComplete="name" aria-label="Full Name" placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-transparent border-b border-charcoal/20 py-3 text-base md:text-sm focus:outline-none focus:border-saffron transition-colors" />;

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="min-h-screen bg-ivory pt-32 pb-24">
        <div className="max-w-5xl mx-auto px-6 md:px-12 flex flex-col-reverse lg:grid lg:grid-cols-2 gap-12 lg:gap-16">
          
          {/* Checkout Form */}
          <div className="w-full">
            <h1 className="font-serif text-3xl md:text-4xl text-charcoal mb-8 uppercase tracking-widest hidden lg:block">
              Checkout
            </h1>
            
            <form ref={checkoutFormRef} onSubmit={handlePayment} className="space-y-12 w-full">
              {/* Step 1: Contact */}
              <section className="w-full">
                <h2 className="text-xs tracking-widest uppercase text-charcoal/50 mb-6 flex items-center gap-4">
                  <span className="w-6 h-6 rounded-full bg-forest text-ivory flex items-center justify-center">1</span>
                  Contact Information
                </h2>
                <div className="space-y-4 w-full">
                  {courseOnly && !signedIn && (
                    <p className="text-sm leading-6 text-charcoal/75">
                      Your course opens with this email. You need no account before.{" "}
                      <Link href="/auth/login?next=/checkout" className="underline underline-offset-4 hover:text-charcoal">I have an account, sign in</Link>
                    </p>
                  )}
                  {courseOnly && nameField}
                  <input required readOnly={hasCourse && signedIn} type="email" autoComplete="email" aria-label="Email Address" placeholder="Email Address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-transparent border-b border-charcoal/20 py-3 text-base md:text-sm focus:outline-none focus:border-saffron transition-colors" />
                  {!courseOnly && <PhoneCountryField phone={phone} setPhone={setPhone} countryCode={phoneCountryCode} setCountryCode={setPhoneCountryCode} />}
                  {!courseOnly && <div className="pt-2">
                    <label htmlFor="referral-code" className="block text-xs uppercase tracking-widest text-charcoal/50 mb-1">
                      {collaboration ? "Referral" : "Referral Code (Optional)"}
                    </label>
                    <input
                      id="referral-code"
                      type="text"
                      maxLength={100}
                      placeholder="Referral Code (Optional)"
                      value={referralCode}
                      readOnly={collaboration}
                      onChange={(e) => setReferralCode(e.target.value)}
                      className="w-full bg-transparent border-b border-charcoal/20 py-3 text-base md:text-sm focus:outline-none focus:border-saffron transition-colors"
                    />
                    <p className="mt-1.5 text-xs text-charcoal/50">
                      {collaboration ? `Your code comes from ${COLLABORATION_REFERRAL}, so the name is filled in for you.` : "Leave empty if you do not have one. For order reference only — no discount or price change applies."}
                    </p>
                  </div>}
                </div>
              </section>

              {/* Step 2: Shipping */}
              {!freeByCode && <section className="w-full">
                <h2 className="text-xs tracking-widest uppercase text-charcoal/50 mb-6 flex items-center gap-4">
                  <span className="w-6 h-6 rounded-full bg-charcoal/10 text-charcoal flex items-center justify-center">2</span>
                  {courseOnly ? "Your Country" : "Shipping Address"}
                </h2>
                <div className="space-y-4 w-full">
                  {!courseOnly && nameField}
                  <LocationFields
                    address={address}
                    setAddress={setAddress}
                    city={city}
                    setCity={setCity}
                    region={region}
                    setRegion={setRegion}
                    country={country}
                    setCountry={setCountry}
                    countryCode={countryCode}
                    setCountryCode={(code)=>{setCountryCode(code);if(foundation||canSplit)setPaymentMethod(undefined)}}
                    postalCode={postalCode}
                    setPostalCode={setPostalCode}
                    countryOnly={courseOnly}
                  />
                </div>
              </section>}
              
              {/* Step 3: Payment Method */}
              {!nothingToPay && <>
              {canSplit && <section>
                <h2 className="mb-6 text-xs uppercase tracking-widest text-charcoal/50">All at once or in installments</h2>
                <div className="space-y-4">
                  {[0, ...INSTALLMENT_CHOICES].map((split) => (
                    <label key={split} className={`flex items-start gap-4 rounded-lg border p-4 transition-colors ${(splitting ? inParts : 0) === split ? "border-forest bg-forest/5" : "border-charcoal/20"} ${split && appliedCoupon ? "opacity-60" : "cursor-pointer hover:border-charcoal/40"}`}>
                      <input type="radio" name="payment_plan" checked={(splitting ? inParts : 0) === split} disabled={split > 0 && Boolean(appliedCoupon)} onChange={() => { setInParts(split); setCheckoutError(""); }} className="mt-1 accent-forest" />
                      <span className="flex-1">
                        <span className="block font-medium text-charcoal">{split ? `In ${split} monthly installments` : "All at once"}</span>
                        {split ? (
                          <span className="mt-2 block space-y-1 text-sm text-charcoal/75">
                            {partsFor(split).map((amount, index) => (
                              <span key={index} className="flex justify-between gap-4"><span>{index ? installmentDay(installmentDue(now, index + 1)) : "Today"}</span><strong className="font-medium">{formatMoney(amount, currency)}</strong></span>
                            ))}
                            <span className="block pt-1 text-xs text-charcoal/65">{appliedCoupon ? "A code or loves can only be used when you pay at once." : "No extra cost. Your place is yours after the first installment."}</span>
                          </span>
                        ) : <span className="mt-1 block text-sm text-charcoal/75">{formatMoney(quote?.total ?? Math.max(0, cartTotal - (appliedCoupon?.discount ?? 0)), currency)}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              </section>}
              <section>
                <h2 className="text-xs tracking-widest uppercase text-charcoal/50 mb-6 flex items-center gap-4">
                  <span className="w-6 h-6 rounded-full bg-charcoal/10 text-charcoal flex items-center justify-center">3</span>
                  Payment Method
                </h2>
                <div className="space-y-4">
                  {foundation?methods.map(method=>{
                    const amount=quoteFor(method);
                    return <label key={method} className={"flex cursor-pointer items-center gap-3 rounded-lg border p-4 "+(method===paymentMethod?"border-forest bg-forest/5":"border-charcoal/20")}>
                      <input type="radio" name="payment_method" checked={method===paymentMethod} onChange={()=>{setPaymentMethod(method);setCheckoutError("")}}/>
                      <span className="flex-1">{labels[method]}</span><strong>{displayPrice(amount.total,amount.currency)}</strong>
                    </label>
                  }):<>
                  {indian && <label className={`flex cursor-pointer items-center gap-4 rounded-lg border p-4 transition-colors ${byUpi ? "border-forest bg-forest/5" : "border-charcoal/20 hover:border-charcoal/40"}`}>
                    <input type="radio" name="payment_method" value="upi" checked={byUpi} onChange={() => { setPaymentMethod("upi"); setCheckoutError(""); }} className="accent-forest" />
                    <span><span className="block font-medium text-charcoal">UPI, our price for India</span><span className="mt-1 block text-xs text-charcoal/65">{displayPrice(quoteFor("upi").total, "INR")}, from any UPI app. The other ways to pay are in euros.</span></span>
                  </label>}
                  {CARD_PAYMENTS_ENABLED && <label className={`flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-colors ${paymentMethod === 'razorpay' ? 'border-forest bg-forest/5' : 'border-charcoal/20 hover:border-charcoal/40'}`}>
                    <input 
                      type="radio" 
                      name="payment_method" 
                      value="razorpay" 
                      checked={paymentMethod === 'razorpay'} 
                      onChange={() => { setPaymentMethod('razorpay'); setCheckoutError(""); }}
                      className="accent-forest"
                    />
                    <div>
                      <h3 className="font-medium text-charcoal">{indian ? "Card, by Razorpay" : "Pay with Razorpay (Cards, UPI, Netbanking)"}</h3>
                      <p className="text-xs text-charcoal/60 mt-1">Instant secure payment processing in EUR.</p>
                    </div>
                  </label>}

                  <label className={`flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-colors ${paymentMethod === 'wise' ? 'border-forest bg-forest/5' : 'border-charcoal/20 hover:border-charcoal/40'}`}>
                    <input 
                      type="radio" 
                      name="payment_method" 
                      value="wise" 
                      checked={paymentMethod === 'wise'} 
                      onChange={() => { setPaymentMethod('wise'); setCheckoutError(""); }}
                      className="accent-forest"
                    />
                    <div>
                      <h3 className="font-medium text-charcoal">Manual Bank Transfer (Wise)</h3>
                      <p className="text-xs text-charcoal/60 mt-1">Best for international customers. We will provide our Wise account details.</p>
                    </div>
                  </label>

                  <label className={`flex items-center gap-4 p-4 rounded-lg border cursor-pointer transition-colors ${paymentMethod === 'paypal' ? 'border-forest bg-forest/5' : 'border-charcoal/20 hover:border-charcoal/40'}`}>
                    <input 
                      type="radio" 
                      name="payment_method" 
                      value="paypal" 
                      checked={paymentMethod === 'paypal'} 
                      onChange={() => { setPaymentMethod('paypal'); setCheckoutError(""); }}
                      className="accent-forest"
                    />
                    <div>
                      <h3 className="font-medium text-charcoal">PayPal</h3>
                      <p className="text-xs text-charcoal/60 mt-1">Fast, safe, and secure international payments.</p>
                      {payPalExtra > 0 && (
                        <p className="mt-2 text-sm leading-6 text-charcoal">
                          PayPal fee ({PAYPAL_COURSE_FEE_PERCENT}%): €{payPalExtra.toFixed(2)}
                          <span className="block text-xs text-charcoal/60">Paying another way? There is no extra fee.</span>
                        </p>
                      )}
                    </div>
                  </label>
                  </>}
                  <p className="text-sm leading-6 text-charcoal/75">The price is the same with Wise and with PayPal.</p>
                </div>
              </section>
              
              <div className="bg-white/50 p-6 rounded-lg border border-charcoal/10">
                <h3 className="font-medium text-charcoal mb-2">Secure Payment</h3>
                {foundation || byUpi ? <p>{upiByHand?"Continue to get our UPI ID and your order number.":paymentMethod==="wise"?"Continue to get your Wise link and order number.":"Your course opens when payment is confirmed."}</p> : paymentMethod === 'razorpay' ? (
                  <>
                    <p className="text-charcoal/80 text-sm leading-relaxed mb-4">
                      Your payment is processed securely via Razorpay. We support all major Credit/Debit cards, UPI, and Netbanking.
                    </p>
                    <div className="flex items-center gap-3 text-forest text-sm font-medium">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      Pay Securely via Razorpay
                    </div>
                  </>
                ) : paymentMethod === 'wise' ? (
                  <>
                    <p className="text-charcoal/80 text-sm leading-relaxed mb-4">
                      You will receive our Wise bank details on the next page to complete your transfer. {appliedCoupon?.collaboration ? "You pay after your harmonium has arrived." : "Your order will be processed once payment is confirmed."}
                    </p>
                    <div className="flex items-center gap-3 text-forest text-sm font-medium">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"/><path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3"/></svg>
                      Manual Bank Transfer
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-charcoal/80 text-sm leading-relaxed mb-4">
                      Your payment will be processed securely via PayPal.
                    </p>
                    <div className="flex items-center gap-3 text-forest text-sm font-medium">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                      Pay Securely via PayPal
                    </div>
                  </>
                )}
              </div>
              </>}
              
              {!freeByCode && courseOnly && <label className="flex gap-3 text-sm leading-relaxed"><input required type="checkbox" checked={termsAreCurrent} onChange={e=>{setTermsAccepted(e.target.checked);setAcceptedFingerprint(e.target.checked?checkoutFingerprint:"");setTermsError(false)}}/><span>{digitalTerms(courseIds)}{splitting && ` ${installmentTerms(parts, now, currency)}`}{" "}<Link href="/course-terms" target="_blank" className="underline underline-offset-2">Read the course terms and refund policy</Link></span></label>}
              {!freeByCode && !courseOnly && <PurchaseTermsAgreement courseTerms={hasCourse ? digitalTerms(courseIds) : undefined} countryCode={countryCode} accepted={termsAreCurrent} onAcceptedChange={(value) => { setTermsAccepted(value); setAcceptedFingerprint(value ? checkoutFingerprint : ""); if (value) setTermsError(false); }} showError={termsError && !termsAreCurrent} />}
              {checkoutError && <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{checkoutError}</p>}
              
              {wiseOrder&&termsAreCurrent&&<div className="space-y-3 rounded-lg border border-forest/30 p-5">
                {wiseOrder.upiTo ? <UpiSteps upiTo={wiseOrder.upiTo} amount={orderTotal} code={wiseOrder.order} /> : <>
                <h3 className="font-serif text-xl"><span>Pay with Wise:</span> <span data-no-translate>{formatEUR(orderTotal)}</span></h3>
                <p>{wiseUrl ? "Open Wise and pay this amount. Write this order number in the message." : "Transfer this amount to the bank account below. Write this order number in the reference."}</p>
                <strong className="block break-all" data-no-translate>{wiseOrder.order}</strong>
                {wiseUrl ? <a href={wiseUrl} target="_blank" rel="noopener noreferrer" className="inline-block bg-forest px-5 py-3 text-ivory">Open Wise</a> : <p className="text-sm leading-6" data-no-translate>vitthal prem travels llp<br />IBAN BE75 9059 5938 2951<br />BIC TRWIBEB1XXX</p>}
                </>}
                <p>Then come back and press “I have paid”. Your course opens when your money arrives, and we send your access by email.</p>
                <p className="text-sm text-charcoal/75">Your order is saved. These steps are in your email too.</p>
              </div>}
              {!courseOnly && !termsAreCurrent && <p className="text-sm text-charcoal/80">To continue to payment, please accept the terms above.</p>}
              {!nothingToPay && paymentMethod === "paypal" ? (
                termsAreCurrent ? <PayPalButton
                          items={items}
                          couponCode={appliedCoupon?.code ?? undefined}
                  consentInput={consentInput}
                  termsAccepted={termsAreCurrent}
                  validateCheckout={() => checkoutFormRef.current?.reportValidity() ?? false}
                  onSuccess={handlePayPalSuccess}
                  onProcessingChange={setIsProcessing}
                /> : <button type="button" disabled className="w-full py-4 bg-forest text-ivory uppercase tracking-widest text-xs opacity-50 cursor-not-allowed">Agree &amp; Continue to Payment</button>
              ) : (
                <button
                  type="submit"
                  disabled={isProcessing || (!freeByCode && !termsAreCurrent)}
                  className="w-full py-4 bg-forest text-ivory uppercase tracking-widest text-xs hover:bg-forest/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {isProcessing ? "Processing..." : freeByCode ? "Open my course" : wiseOrder ? "I have paid" : upiByHand ? "Continue to UPI" : foundation && paymentMethod==="wise" ? "Continue to Wise" : paidByLoves ? "Agree & Use my loves" : "Agree & Continue to Payment"}
                </button>
              )}
            </form>
          </div>

          {/* Order Summary */}
          <div className="bg-sandstone/10 p-8 md:p-12 h-fit rounded-sm border border-wood/10">
            <h2 className="font-serif text-2xl text-charcoal mb-8">Order Summary</h2>
            
            <div className="space-y-6 mb-8">
              {items.map(item => (
                <div key={item.id} className="flex justify-between items-center">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 shrink-0 bg-sandstone/30 relative">
                      <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${item.image})` }} />
                      <span className="absolute -top-2 -right-2 bg-charcoal text-ivory text-[10px] w-5 h-5 rounded-full flex items-center justify-center">
                        {item.quantity}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-serif text-charcoal">{item.name}</h3>
                      {!isCourseProduct(item.id) && <p className="mt-1 text-xs leading-relaxed text-charcoal/70">{shippingLine(!prices.inStock.includes(item.id))}</p>}
                      {isCourseProduct(item.id) && <CourseOfferNote courseId={item.id} className="mt-1 text-xs text-[#1b4648]" />}
                      {isLevel2(item.id) && <OpeningDay courseId={item.id} className="mt-1 text-sm text-[#1b4648]" />}
                    </div>
                  </div>
                  <div className="shrink-0 pl-3 text-right text-sm tracking-widest">
                    {!foundation && !byUpi && isCourseProduct(item.id) && item.priceEUR < getCoursePrice(item.id, prices, now).mainPriceEUR && (
                      <s className="mr-2 text-charcoal/50">
                        <span className="sr-only">Old price </span>
                        {formatEUR(getCoursePrice(item.id, prices, now).mainPriceEUR)}
                      </s>
                    )}
                    {displayPrice(quote?.subtotal??item.priceEUR * item.quantity,currency)}
                  </div>
                </div>
              ))}
              <GiftRow gift={gift} />
            </div>
            
            {!indian && <CheckoutVoices />}
            <div className="border-t border-charcoal/10 pt-6 pb-6">
              <label htmlFor="coupon-code" className="block text-xs uppercase tracking-widest text-charcoal/60 mb-3">Do you have a code?</label>
              <div className="flex gap-2">
                <input id="coupon-code" value={couponInput} onChange={(event) => setCouponInput(event.target.value.toUpperCase())} placeholder="Enter code" className="min-w-0 flex-1 bg-transparent border border-charcoal/20 px-3 py-2 text-sm uppercase focus:outline-none focus:border-saffron" />
                <button type="button" disabled={!couponInput.trim()} onClick={() => void applyCoupon()} className="border border-forest px-4 py-2 text-xs uppercase tracking-widest text-forest hover:bg-forest hover:text-ivory">Apply</button>
              </div>
              {appliedCoupon && <p role="status" className="mt-2 text-sm text-forest">{appliedCoupon.description}{appliedCoupon.kind === "coupon" ? " applied" : ""}. <button type="button" onClick={() => { setAppliedCoupon(null); setCouponInput(""); }} className="cursor-pointer underline underline-offset-4">Take it off</button></p>}
              {withoutGift && appliedCoupon?.kind === "coupon" && (
                <div className="mt-4 border-l-[3px] border-[#ad684d] bg-[#f4efe5] p-4 text-charcoal">
                  {plainItems.some(({ id }) => id === LEVEL_1_ID) ? (
                    <p className="text-sm leading-6">{`With your code, Level 1 costs €${LEVEL_1_WITH_COUPON_EUR} beside the harmonium.`}</p>
                  ) : (
                    <>
                      <p className="text-sm leading-6">The free Level 1 course comes only with a harmonium at its full price. With your code, you can add it at a special price.</p>
                      <button type="button" onClick={addLevel1} className="mt-3 min-h-11 border border-forest px-4 py-2 text-sm text-forest hover:bg-forest hover:text-ivory">{`Add Level 1 for €${LEVEL_1_WITH_COUPON_EUR}`}</button>
                    </>
                  )}
                </div>
              )}
              {withoutGift && appliedCoupon?.kind !== "coupon" && <p className="mt-2 text-sm leading-6 text-charcoal/75">It takes the place of the free Level 1 course that comes with a harmonium. Take it off to have the course back.</p>}
              {couponError && <p className="mt-2 text-sm text-red-700" role="alert">{couponError}</p>}
              <LovesLine items={items} applied={appliedCoupon} onApply={(gift) => { setCouponError(""); setCouponInput(""); setAppliedCoupon(gift); }} />
            </div>

            <div className="border-t border-charcoal/10 pt-6 space-y-4 mb-6">
              <div className="flex justify-between text-sm text-charcoal/60">
                <span>Subtotal</span>
                <span>{displayPrice(quote?.subtotal??cartTotal,currency)}</span>
              </div>
              {appliedCoupon && (
                <div className="flex justify-between text-sm text-forest">
                  <span>{appliedCoupon.kind === "loves" ? `Your gift (${appliedCoupon.loves} loves)` : `Discount (${appliedCoupon.code})`}</span>
                  <span>-{displayPrice(quote?.discount??appliedCoupon.discount,currency)}</span>
                </div>
              )}
              {!courseOnly && <div className="flex justify-between text-sm text-charcoal/60">
                <span>Delivery</span>
                <span>{deliveryFee ? `€${deliveryFee.toLocaleString()}` : "Included"}</span>
              </div>}
              {paypalFee > 0 && (
                <div className="flex justify-between text-sm text-charcoal">
                  <span>PayPal fee ({PAYPAL_COURSE_FEE_PERCENT}%)</span>
                  <span>€{paypalFee.toFixed(2)}</span>
                </div>
              )}
            </div>
            
            <div className="border-t border-charcoal/10 pt-6 flex justify-between items-end">
              <span className="text-sm uppercase tracking-widest text-charcoal/60">Total</span>
              <span className="font-serif text-3xl text-charcoal">
                <span className="text-xs uppercase tracking-widest mr-2 opacity-50">{currency}</span>
                {displayPrice(quote?.subtotal??(cartTotal + deliveryFee + (appliedCoupon ? 0 : paypalFee)),currency)}
              </span>
            </div>
            {!courseOnly && <p className="mt-4 text-sm leading-relaxed text-charcoal/80"><strong className="font-medium">Not included:</strong> customs duty, VAT and import fees in your country. You pay them there when the harmonium arrives.</p>}
            {appliedCoupon && (
              <div className="mt-4 flex justify-between items-end border-t border-forest/30 pt-4 text-forest">
                <span className="text-sm uppercase tracking-widest">Discounted total</span>
                <span className="font-serif text-2xl">{currency} {orderTotal.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span>
              </div>
            )}
            {splitting && (
              <div className="mt-4 border-t border-forest/30 pt-4 text-forest">
                <div className="flex items-end justify-between"><span className="text-sm uppercase tracking-widest">To pay today</span><span className="font-serif text-2xl">{formatMoney(orderTotal, currency)}</span></div>
                <p className="mt-2 text-sm text-charcoal/75">Installment 1 of {parts.length}</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </>
  );
}
