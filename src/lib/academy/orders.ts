import type { SupabaseClient } from "@supabase/supabase-js";
import { addLevel1OfLevel2 } from "@/lib/bundles";
import { closeCourse, grantCourse, type AccessSource } from "@/lib/academy/access";
import { updateCheckoutPayment, type OrderSnapshot } from "@/lib/checkoutConsent";
import { addPaidPack, bookPaidLesson, cancelRefundedLesson, takeBackPack } from "@/lib/academy/liveLessons";
import { isCourseProduct, isTaught, LEVEL_1_ID } from "@/lib/coursePricing";
import { sendOrderConfirmationOnce } from "@/lib/orderConfirmation";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type OrderRow = {
  id: string;
  customer_email: string;
  customer_name: string | null;
  order_snapshot: OrderSnapshot | null;
  payment_status: string;
  payment_reference: string | null;
  opened_at: string | null;
};
const ORDER = "id,customer_email,customer_name,order_snapshot,payment_status,payment_reference,opened_at";

/** Which courses an order opens. Level 1 is part of Level 2, and a gift with a harmonium at its full price. */
export function coursesOfOrder(items: { id: string }[], giftWithHarmonium = true) {
  const courses = new Map<string, AccessSource>();
  for (const { id } of items) if (isCourseProduct(id)) courses.set(id, "paid");
  addLevel1OfLevel2(courses);
  if (giftWithHarmonium && items.some(({ id }) => !isTaught(id)) && !courses.has(LEVEL_1_ID)) courses.set(LEVEL_1_ID, "harmonium");
  return courses;
}

export type OpenedCourse = { courseId: string; userId: string; isNew: boolean; already: boolean; emailSent: boolean };

/** Opens everything a paid order contains, sends the welcome emails, and counts the code or the loves. Safe to call again. */
export async function openOrder(admin: SupabaseClient, orderId: string, giftWithHarmonium = true): Promise<OpenedCourse[]> {
  const { data } = await admin.from("checkout_orders").select(ORDER).eq("id", orderId).maybeSingle();
  const order = data as OrderRow | null;
  if (!order || !["paid","wise_review"].includes(order.payment_status)) return [];
  const snapshot = order.order_snapshot;

  const opened: OpenedCourse[] = [];
  for (const [courseId, source] of coursesOfOrder(snapshot?.items ?? [], giftWithHarmonium && snapshot?.level1Gift !== null)) {
    const granted = await grantCourse(admin, {
      email: order.customer_email,
      name: order.customer_name,
      userId: snapshot?.studentId,
      courseId,
      source,
      orderId: order.id,
      paymentReference: order.payment_reference ?? order.id,
    });
    opened.push({ courseId, ...granted });
  }
  if (snapshot?.lessonId) await bookPaidLesson(admin, snapshot.lessonId, order.id);
  if (snapshot?.lessonPack && snapshot.studentId) await addPaidPack(admin, snapshot.studentId, snapshot.lessonPack, order.id);
  await Promise.all([
    snapshot?.codeCourseId && snapshot.couponCode
      ? admin.rpc("use_course_code", { p_code: snapshot.couponCode, p_email: order.customer_email, p_user_id: opened[0]?.userId ?? null, p_order_id: order.id })
      : null,
    snapshot?.loves
      ? admin.from("student_gift_uses").update({ status: "used", updated_at: new Date().toISOString() }).eq("order_id", order.id)
      : null,
  ]);
  await admin.from("checkout_orders").update({ opened_at: order.opened_at ?? new Date().toISOString() }).eq("id", order.id);
  return opened;
}

type Payment = { consentId: unknown; provider: "razorpay" | "paypal" | "loves"; reference: string };

/**
 * The one place where a confirmed payment becomes an open course.
 * The thank-you page and the message from the payment company both come here, in any order.
 */
export async function fulfilPayment({ consentId, provider, reference }: Payment) {
  const orderId = await updateCheckoutPayment(consentId, { provider, status: "paid", reference });

  let opened: OpenedCourse[] = [];
  const admin = createSupabaseAdminClient();
  try {
    if (admin) opened = await openOrder(admin, orderId);
  } catch (error) {
    // The payment is saved. The message from the payment company and the daily check open the course again.
    console.error("Paid order could not be opened:", orderId, error);
  }

  let emailSent = false;
  let emailError: string | null = null;
  if (admin && (!opened.length || opened[0].courseId === LEVEL_1_ID)) {
    const {data:row}=await admin.from("checkout_orders").select("order_snapshot").eq("id",orderId).single();
    if (row?.order_snapshot?.items?.length === 1 && row.order_snapshot.items[0].id === LEVEL_1_ID) {
      return { orderId, opened, emailSent: opened[0]?.emailSent ?? false, emailError };
    }
  }
  if (provider !== "loves") {
    try {
      await sendOrderConfirmationOnce({ consentId: String(consentId), paymentId: reference, paymentMethod: provider });
      emailSent = true;
    } catch (error) {
      emailError = error instanceof Error ? error.message : "The invoice email could not be sent.";
      console.error("Order confirmation email:", error);
    }
  }
  return { orderId, opened, emailSent, emailError };
}

/** A bank transfer has arrived: the team says so in admin. */
export async function confirmBankTransfer(admin: SupabaseClient, orderId: string) {
  const { error } = await admin.from("checkout_orders").update({ payment_status: "paid" }).eq("id", orderId).eq("payment_provider", "wise").eq("payment_status", "awaiting_payment").select("id").single();
  if (error) throw new Error("The order could not be saved as paid.");
  return openOrder(admin, orderId);
}

/** The whole payment went back: the courses of this order close, and its loves return. */
export async function refundOrder(admin: SupabaseClient, orderId: string) {
  const { error } = await admin.from("checkout_orders").update({ payment_status: "refunded", refunded_at: new Date().toISOString() }).eq("id", orderId).neq("payment_status", "refunded");
  if (error) throw new Error(`The refund was not saved: ${error.message}`);
  const { data } = await admin.from("course_enrollments").select("user_id,course_id").eq("order_id", orderId).eq("status", "active");
  await Promise.all([
    ...(data ?? []).map((row) => closeCourse(admin, row.user_id, row.course_id)),
    cancelRefundedLesson(admin, orderId),
    takeBackPack(admin, orderId),
    admin.from("student_gift_uses").update({ status: "returned", updated_at: new Date().toISOString() }).eq("order_id", orderId),
  ]);
}

/** The order behind a payment, for messages about refunds. */
export async function orderByPayment(admin: SupabaseClient, provider: string, reference: string) {
  const { data } = await admin.from("checkout_orders").select("id").eq("payment_provider", provider).eq("payment_reference", reference).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

const hasCourse = (order: Pick<OrderRow, "order_snapshot">) => (order.order_snapshot?.items ?? []).some((item) => isTaught(item.id));

/** Paid orders that were never opened. `since` also includes harmonium orders from that moment on. */
export async function openWaitingOrders(admin: SupabaseClient, { since, limit = 25 }: { since?: Date; limit?: number } = {}) {
  let query = admin.from("checkout_orders").select(ORDER).in("payment_status", ["paid", "wise_review"]).is("opened_at", null).order("created_at");
  if (since) query = query.gte("created_at", since.toISOString());
  const { data, error } = await query.limit(1000);
  if (error) throw new Error("The orders could not be loaded. Has the new SQL file been run?");
  const orders = ((data ?? []) as OrderRow[]).filter((order) => since || hasCourse(order));
  let opened = 0;
  let failed = 0;
  for (const order of orders.slice(0, limit)) {
    try {
      await openOrder(admin, order.id, Boolean(since));
      opened += 1;
    } catch (reason) {
      failed += 1;
      console.error("Paid order could not be opened:", order.id, reason);
    }
  }
  return { opened, failed, left: Math.max(0, orders.length - opened) };
}

/** A paid course order of the last days that is still closed, for example after a server error, opens here. Older ones wait for the button on the Students page. */
export async function openRecentPaid(admin: SupabaseClient, since: Date) {
  const { data, error } = await admin.from("checkout_orders").select(ORDER).eq("payment_status", "paid").is("opened_at", null).gte("created_at", since.toISOString()).order("created_at").limit(20);
  if (error) throw new Error(error.message);
  let opened = 0;
  for (const order of ((data ?? []) as OrderRow[]).filter(hasCourse)) {
    try {
      if ((await openOrder(admin, order.id)).length) opened += 1;
    } catch (reason) {
      console.error("Paid order could not be opened:", order.id, reason);
    }
  }
  return opened;
}

/** For the Students page: how many earlier orders wait, and which bank transfers have not arrived. */
export async function waitingOrders(admin: SupabaseClient) {
  const [{ data: paid }, { data: transfers }] = await Promise.all([
    admin.from("checkout_orders").select("order_snapshot").in("payment_status", ["paid", "wise_review"]).is("opened_at", null).limit(1000),
    admin.from("checkout_orders").select("id,customer_email,customer_name,order_total,order_snapshot,created_at,payment_status").eq("payment_provider", "wise").in("payment_status", ["awaiting_payment","wise_review"]).order("created_at", { ascending: false }).limit(200),
  ]);
  return {
    paidWaiting: ((paid ?? []) as Pick<OrderRow, "order_snapshot">[]).filter(hasCourse).length,
    transfers: (transfers ?? []).filter(hasCourse).map((order) => ({
      id: order.id as string,
      email: order.customer_email as string,
      name: (order.customer_name as string | null) ?? "",
      reported: order.payment_status==="wise_review",
      total: Number(order.order_total),
      items: ((order.order_snapshot as OrderSnapshot).items ?? []).map((item) => item.name).join(", "),
      createdAt: order.created_at as string,
    })),
  };
}
