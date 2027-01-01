import type { SupabaseClient } from "@supabase/supabase-js";
import { CARD_PAYMENTS_ENABLED, DIGITAL_POLICY_VERSION, formatMoney, transferCode } from "@/lib/academy/courseCheckout";
import { getAcademySettings } from "@/lib/academySettings";
import { courseTitle } from "@/lib/academy/courseHome";
import { academyMail, firstNameOf } from "@/lib/academyMail";
import type { OrderSnapshot } from "@/lib/checkoutConsent";
import { COURSES, isCourseProduct } from "@/lib/coursePricing";
import { installmentDay, installmentDue, installmentName, installmentPath, type InstallmentMark } from "@/lib/installments";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { TEAM_EMAIL } from "@/lib/teamEmail";

type PlanOrder = {
  id: string;
  customer_email: string;
  customer_name: string | null;
  country_code: string;
  customer_snapshot: Record<string, string>;
  order_snapshot: OrderSnapshot & { installment: InstallmentMark };
  payment_status: string;
};
const PLAN_ORDER = "id,customer_email,customer_name,country_code,customer_snapshot,order_snapshot,payment_status";

export type InstallmentPlan = {
  orderId: string;
  courseId: string;
  email: string;
  name: string;
  amounts: number[];
  currency: "EUR" | "INR";
  startedAt: string;
  /** The parts that are paid, such as [1, 2]. */
  paid: number[];
  /** Parts whose bank transfer is on its way. */
  waiting: number[];
  /** Nothing is left when the last part is paid. */
  next: { part: number; amount: number; due: string } | null;
};

function toPlan(first: PlanOrder, later: PlanOrder[]): InstallmentPlan | null {
  const { installment, items } = first.order_snapshot;
  const courseId = items[0]?.id;
  if (!courseId || !isCourseProduct(courseId)) return null;
  const partsWith = (status: string, byTransfer = false) =>
    later.filter((order) => order.payment_status === status && (!byTransfer || order.order_snapshot.method === "wise" || order.order_snapshot.upiTo)).map((order) => order.order_snapshot.installment.part);
  const paid = [...new Set([1, ...partsWith("paid")])].sort((a, b) => a - b);
  const part = installment.amounts.findIndex((_, index) => !paid.includes(index + 1)) + 1;
  return {
    orderId: first.id,
    courseId,
    email: first.customer_email,
    name: first.customer_name ?? "",
    amounts: installment.amounts,
    currency: installment.currency ?? "EUR",
    startedAt: installment.startedAt,
    paid,
    waiting: partsWith("awaiting_payment", true).filter((entry) => !paid.includes(entry)),
    next: part ? { part, amount: installment.amounts[part - 1], due: installmentDue(installment.startedAt, part).toISOString() } : null,
  };
}

/** Everyone whose first part is paid. A refunded first part ends the plan. */
async function loadPlans(admin: SupabaseClient, orderId?: string) {
  let firsts = admin.from("checkout_orders").select(PLAN_ORDER).eq("payment_status", "paid").eq("order_snapshot->installment->>part", "1").order("created_at", { ascending: false }).limit(1000);
  let laters = admin.from("checkout_orders").select(PLAN_ORDER).in("payment_status", ["paid", "awaiting_payment"]).not("order_snapshot->installment->>firstOrderId", "is", null).limit(3000);
  if (orderId) {
    firsts = firsts.eq("id", orderId);
    laters = laters.eq("order_snapshot->installment->>firstOrderId", orderId);
  }
  const [first, later] = await Promise.all([firsts, laters]);
  if (first.error || later.error) throw new Error("The installments could not be loaded.");
  const laterOrders = later.data as unknown as PlanOrder[];
  return (first.data as unknown as PlanOrder[]).flatMap((order) => {
    const plan = toPlan(order, laterOrders.filter((entry) => entry.order_snapshot.installment.firstOrderId === order.id));
    return plan ? [{ order, plan }] : [];
  });
}

export async function installmentPlan(admin: SupabaseClient, orderId: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(orderId)) return null;
  return (await loadPlans(admin, orderId))[0] ?? null;
}

/** For the Students page: everyone who still has a part to pay, the earliest date first. */
export async function openInstallments(admin: SupabaseClient) {
  return (await loadPlans(admin))
    .flatMap(({ plan }) => (plan.next ? [{ ...plan, next: plan.next, link: siteUrl() + installmentPath(plan.orderId) }] : []))
    .sort((a, b) => a.next.due.localeCompare(b.next.due));
}

/** The order for the next part. The amount is the one agreed on the first day, never one from the browser. */
export async function startInstallment(admin: SupabaseClient, orderId: string, part: number, method: "razorpay" | "paypal" | "wise" | "upi") {
  const found = await installmentPlan(admin, orderId);
  if (!found) throw new Error("This payment link is not known. Please write to us and we will help you.");
  const { order, plan } = found;
  if (!plan.next || plan.next.part !== part) throw new Error("This installment is paid already. Please reload the page.");
  const { installment, items, studentId } = order.order_snapshot;
  const amount = plan.next.amount;
  const rupees = plan.currency === "INR";
  if (rupees !== (method === "upi")) throw new Error(rupees ? "These installments are in rupees and paid by UPI." : "Please choose PayPal or bank transfer.");
  if (method === "razorpay" && !CARD_PAYMENTS_ENABLED) throw new Error("Card payment is not available at the moment. Please choose Wise or PayPal.");
  const line = { ...items[0], name: installmentName(COURSES[plan.courseId].orderName, part, installment.of), quantity: 1, ...(rupees ? {} : { priceEUR: amount }) };
  const upiTo = rupees ? (await getAcademySettings()).upiId : "";
  const mark: InstallmentMark = { part, of: installment.of, amounts: installment.amounts, ...(rupees ? { currency: "INR" as const } : {}), startedAt: installment.startedAt, firstOrderId: order.id };
  const { data, error } = await admin.rpc("create_checkout_consent", {
    p_email: order.customer_email,
    p_country_code: order.country_code,
    p_currency: plan.currency,
    p_order_total: amount,
    p_order_snapshot: { method, ...(rupees ? { currency: "INR" } : {}), ...(upiTo ? { upiTo } : {}), items: [line], subtotal: amount, deliveryFee: 0, discount: 0, paypalFee: 0, couponCode: null, codeCourseId: null, loves: 0, referralCode: null, studentId: studentId ?? null, installment: mark },
    p_customer_snapshot: order.customer_snapshot,
    p_policy_version: DIGITAL_POLICY_VERSION,
    p_policy_snapshot: { version: DIGITAL_POLICY_VERSION, terms: `Installment ${part} of ${installment.of}. The terms were accepted with the first order ${order.id}.` },
  });
  if (error) {
    console.error("Installment order:", error);
    throw new Error("The payment could not be prepared. Please try again.");
  }
  if (!upiTo) return { consentId: data as string, total: amount };
  const { data: receipt } = await admin.from("checkout_policy_acceptances").select("order_id").eq("id", data).single();
  if (!receipt) throw new Error("The payment could not be prepared. Please try again.");
  return { consentId: data as string, total: amount, upiTo, code: transferCode(receipt.order_id) };
}

const DAY = 86_400_000;
const SOON_DAYS = 3;
const LATE_DAYS = 5;

/** Which reminder a plan needs today: one before the date, and one when the date has passed. */
export function reminderFor(next: { part: number; due: string }, waiting: number[], now: number) {
  if (waiting.includes(next.part)) return null;
  const due = Date.parse(next.due);
  if (now >= due + LATE_DAYS * DAY) return `${next.part}-late`;
  return now >= due - SOON_DAYS * DAY ? `${next.part}-soon` : null;
}

/** Runs once a day. Every reminder goes out once. */
export async function sendInstallmentReminders(admin: SupabaseClient, now = Date.now()) {
  let sent = 0;
  let failed = 0;
  for (const { order, plan } of await loadPlans(admin)) {
    if (!plan.next) continue;
    const reminder = reminderFor(plan.next, plan.waiting, now);
    const before = order.order_snapshot.installment.reminded ?? null;
    if (!reminder || reminder === before) continue;

    const mark = (reminded: string | null) => ({ order_snapshot: { ...order.order_snapshot, installment: { ...order.order_snapshot.installment, reminded } } });
    const path = "order_snapshot->installment->>reminded";
    const claim = admin.from("checkout_orders").update(mark(reminder)).eq("id", order.id);
    const { data: claimed } = await (before ? claim.eq(path, before) : claim.is(path, null)).select("id").maybeSingle();
    if (!claimed) continue;

    const { part, amount, due } = plan.next;
    const late = reminder.endsWith("late");
    const course = courseTitle(plan.courseId);
    const day = installmentDay(new Date(due));
    const mails = [
      academyMail({
        to: plan.email,
        subject: late ? `A gentle reminder: installment ${part} of ${plan.amounts.length} for ${course}` : `Your next installment for ${course}`,
        heading: late ? "A gentle reminder" : "Your next installment",
        paragraphs: [
          `Dear ${firstNameOf(plan.name)},`,
          late
            ? `Installment ${part} of ${plan.amounts.length} for ${course} was planned for ${day}. It is ${formatMoney(amount, plan.currency)}.`
            : `Thank you for singing with us. Installment ${part} of ${plan.amounts.length} for ${course} is planned for ${day}. It is ${formatMoney(amount, plan.currency)}.`,
          "Nothing is taken automatically. Please use the button below when you are ready.",
        ],
        button: { label: `Pay ${formatMoney(amount, plan.currency)}`, url: siteUrl() + installmentPath(plan.orderId) },
        after: ["Do you need a little more time? Just reply to this email."],
      }),
    ];
    if (late)
      mails.push(
        academyMail({
          to: TEAM_EMAIL,
          signed: false,
          subject: `Installment not paid yet: ${plan.name || plan.email}, ${formatMoney(amount, plan.currency)}`.replace(/[\r\n]+/g, " "),
          heading: "An installment is late",
          paragraphs: [`${plan.name || plan.email} (${plan.email}) has not paid installment ${part} of ${plan.amounts.length} for ${course}. It was planned for ${day}. A reminder went out today. The course stays open until you close it.`],
          button: { label: "Open the students page", url: `${siteUrl()}/admin/students` },
        }),
      );
    const mail = await sendTransactionalEmails(mails).catch(() => null);
    if (mail?.results[0]?.delivered) sent += 1;
    else {
      failed += 1;
      await admin.from("checkout_orders").update(mark(before)).eq("id", order.id);
    }
  }
  return { sent, failed };
}
