import type { Metadata } from "next";
import Link from "next/link";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { DIGITAL_POLICY_VERSION } from "@/lib/academy/courseCheckout";

export const metadata: Metadata = {
  title: "Course Terms & Refund Policy | JustPrem",
  description: "What you buy, how you get access, how payment works and when a JustPrem course can be refunded.",
};

const link = "underline underline-offset-2 hover:text-saffron";
const EMAIL = <a className={link} href="mailto:connect@justprem.in">connect@justprem.in</a>;

const SECTIONS: Array<{ id: string; title: string; body: React.ReactNode[] }> = [
  {
    id: "what-you-buy",
    title: "What you buy",
    body: [
      <><strong>Level 1, Awakening,</strong> is fully recorded. You learn in your own time, and there are no live lessons in it.</>,
      <><strong>Level 2, Bhāva,</strong> has two options. One is the recorded course together with private live lessons with a teacher. The other is the recorded course on its own, without live lessons. The option you choose is named on your order.</>,
      <><strong>Level 3, six months of sādhanā,</strong> is mainly live, in a small circle. We agree on the dates and the payment with you personally before you pay.</>,
      <>The course page tells you what is included. Please read it, and try the free first lesson, before you buy. Every student is different, so we cannot promise how fast you will progress.</>,
    ],
  },
  {
    id: "access",
    title: "Your access",
    body: [
      <>Your course opens once your payment has reached us. You can register for Level 2 before the day it goes live. Its recorded lessons then open on the day named on its page, and private lessons that belong to your option can take place before that day. We send the way in to the email address you gave at checkout. A bank transfer can take a few days.</>,
      <>Level 1 comes with lifetime access to its recorded lessons.</>,
      <>Your access is personal, on up to two devices. Please do not share your login, and do not copy, record, publish or sell the videos, the handbook or other materials. They stay the property of JustPrem. We may close the access of someone who does this.</>,
    ],
  },
  {
    id: "payment",
    title: "Price and payment",
    body: [
      <>You pay the price shown at checkout when you order. A later offer or price change does not alter an order that is already paid.</>,
      <>Where we offer payment in installments, it is one purchase paid in parts, and you agree to pay all of them. You see every amount and date before you pay the first one. If an installment stays unpaid we write to you first, and we may pause your access until it is paid.</>,
    ],
  },
  {
    id: "refunds",
    title: "Refund policy",
    body: [
      <><strong>Once a course is paid and open, it is not refunded.</strong> The recorded lessons are yours to use from the first moment, so we do not give money back for a change of mind, for lack of time, or for lessons you did not watch. This is also true for installments you have already paid.</>,
      <>We do refund you when:</>,
      <ul key="list" className="list-disc space-y-2 pl-5">
        <li>you paid twice, or paid too much by mistake;</li>
        <li>we cannot open or deliver the course you paid for;</li>
        <li>the course is faulty or clearly different from its description, and we cannot put it right in a reasonable time;</li>
        <li>the law gives you a right to a refund.</li>
      </ul>,
      <>Write to {EMAIL} with your order number. When a refund is due, we send it to the payment method you used, within 14 days.</>,
    ],
  },
  {
    id: "withdrawal",
    title: "If you live in the EU or the United Kingdom",
    body: [
      <>The law normally gives you 14 days after an online purchase to change your mind.</>,
      <><strong>Recorded courses and the digital book:</strong> at checkout you ask us to open them straight away, and you confirm that you lose this right once they open. Until they are open, you can still withdraw and get your money back.</>,
      <><strong>Courses with live lessons:</strong> you can withdraw within 14 days of your purchase. If you asked us to start during that time, you pay only for the part you have already received, and we refund the rest. After 14 days the refund policy above applies.</>,
      <>To withdraw, use the <Link className={link} href="/withdraw-from-contract">withdrawal form</Link> or write to {EMAIL}.</>,
    ],
  },
  {
    id: "live-lessons",
    title: "Live lessons",
    body: [
      ...(LIVE_LESSONS_ENABLED
        ? [<>A student can also add a single private lesson. You choose a time, and the lesson is booked when it is paid. If you live in the EU or the United Kingdom, you can withdraw within 14 days, but not after the lesson has taken place.</>,
           <>Private lessons can also be bought as a package. You can move or cancel a lesson on your lessons page until 24 hours before it starts, and it is not lost. If you withdraw from a package within 14 days, you pay only for the lessons that have already taken place.</>,
           <>A lesson is recorded only if you agree to it when you book. The recording is private, and you can watch it for 90 days.</>]
        : []),
      <>If you cannot come to a private lesson, tell us as early as you can and we look for another time together. If a teacher has to cancel, you get a new time.</>,
    ],
  },
  {
    id: "contact",
    title: "Questions and complaints",
    body: [
      <>Write to {EMAIL} or call or message +91 9289001698. We aim to answer a complaint within 48 hours and to settle it within one month.</>,
      <>Courses are sold by VITTHAL PREM TRAVELS LLP, India, under the name JustPrem. Nothing on this page takes away the consumer rights you have in the country where you live. The version you accepted at checkout is the one that applies to your order.</>,
    ],
  },
];

export default function CourseTermsPage() {
  return (
    <main className="min-h-screen bg-ivory px-6 pb-24 pt-32 text-charcoal">
      <article className="mx-auto max-w-3xl">
        <p className="text-xs uppercase tracking-[0.2em] text-saffron">Sound of Devotion · Courses</p>
        <h1 className="mt-4 font-serif text-4xl">Course Terms &amp; Refund Policy</h1>
        <p className="mt-5 leading-7 text-charcoal/75">
          In short: Level 1 is fully recorded and opens as soon as your payment arrives. Once a course is paid and open, it is not refunded, except in the cases below.
        </p>
        <div className="mt-10 space-y-10">
          {SECTIONS.map(({ id, title, body }) => (
            <section key={id} id={id} className="scroll-mt-28 border-t border-charcoal/15 pt-6">
              <h2 className="font-serif text-2xl">{title}</h2>
              <div className="mt-4 space-y-4 text-sm leading-7 text-charcoal/80">
                {body.map((part, index) => (typeof part === "object" && part && "type" in part && part.type === "ul" ? part : <p key={index}>{part}</p>))}
              </div>
            </section>
          ))}
        </div>
        <p className="mt-12 text-xs text-charcoal/65">
          Version {DIGITAL_POLICY_VERSION.replace("digital-", "")}. Buying a harmonium? Read the <Link className={link} href="/harmonium-purchase-terms">harmonium purchase terms</Link>.
        </p>
      </article>
    </main>
  );
}
