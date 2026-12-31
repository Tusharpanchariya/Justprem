import type { Metadata } from "next";
import { InstallmentPayment } from "@/components/commerce/InstallmentPayment";
import { courseTitle } from "@/lib/academy/courseHome";
import { installmentPlan } from "@/lib/academy/installmentPlan";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your installments | JustPrem", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** Opened from the link in an email. It shows the course and the amounts, never the name or the email of the buyer. */
export default async function InstallmentsPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const admin = createSupabaseAdminClient();
  const found = admin && (await installmentPlan(admin, orderId).catch(() => null));
  if (!found) {
    return (
      <main className="min-h-[75vh] bg-ivory px-6 pb-24 pt-40 text-center text-charcoal">
        <h1 className="font-serif text-4xl">We could not find this payment.</h1>
        <p className="mx-auto mt-5 max-w-md leading-7 text-charcoal/75">Please open the link from your email again, or write to <a href="mailto:connect@justprem.in" className="underline underline-offset-4">connect@justprem.in</a> and we will help you.</p>
      </main>
    );
  }
  const { amounts, currency, startedAt, paid, waiting, next } = found.plan;
  return <InstallmentPayment orderId={found.plan.orderId} course={courseTitle(found.plan.courseId)} amounts={amounts} currency={currency} startedAt={startedAt} paid={paid} waiting={waiting} next={next} />;
}
