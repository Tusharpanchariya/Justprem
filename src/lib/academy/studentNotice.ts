import { isVoice } from "@/lib/i18n/voices";
import type { SupabaseClient } from "@supabase/supabase-js";
import { academyMail } from "@/lib/academyMail";
import { getAcademySettings } from "@/lib/academySettings";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { courseTitle } from "./courseHome";
import { displayPrice } from "./courseCheckout";
import { BOOK_ID } from "@/lib/coursePricing";

export async function enrollmentDetails(
  db: SupabaseClient,
  orderId: string | null,
  source: string | null,
) {
  const order = orderId
    ? (
        await db
          .from("checkout_orders")
          .select(
            "order_total,currency,customer_snapshot,payment_status,payment_provider,order_snapshot,created_at",
          )
          .eq("id", orderId)
          .maybeSingle()
      ).data
    : null;
  const wise = order?.payment_status === "wise_review";
  const gift = source === "harmonium" || source === "team" || source === "code";
  const method = gift
    ? source === "harmonium"
      ? "Harmonium gift"
      : source === "code"
        ? "Access code"
        : "Gift"
    : order?.order_snapshot?.method === "upi"
      ? "UPI"
      : order?.payment_provider === "razorpay"
        ? "Card"
        : order?.payment_provider === "paypal"
          ? "PayPal"
          : order?.payment_provider === "wise"
            ? "Wise"
            : "Course access";
  const amount =
    order && !gift
      ? displayPrice(Number(order.order_total), order.currency)
      : "Included";
  const date = order
    ? new Date(order.created_at).toLocaleDateString("en-GB", {
        dateStyle: "long",
        timeZone: "Europe/Berlin",
      })
    : "";
  return {
    orderId,
    wise,
    method,
    amount,
    date,
    country: String(order?.customer_snapshot?.country ?? ""),
  };
}
export type EnrollmentDetails = Awaited<ReturnType<typeof enrollmentDetails>>;
export async function notifyTeam(
  db: SupabaseClient,
  id: string,
  courseId: string,
  name: string,
  email: string,
  details: EnrollmentDetails,
) {
  if (courseId === BOOK_ID || isVoice(courseId)) return;
  const { studentRecipients } = await getAcademySettings();
  const { count } = await db
    .from("course_enrollments")
    .select("id", { head: true, count: "exact" })
    .eq("course_id", courseId)
    .eq("status", "active");
  const { wise, method, amount, date, country, orderId } = details;
  const course = courseTitle(courseId);
  const url =
    siteUrl() +
    "/admin/students" +
    (wise ? "?decision=received#order-" + orderId : "#student-" + id);
  await Promise.all(
    studentRecipients.map(async (to) => {
      const key = {
        enrollment_id: id,
        recipient: to.toLowerCase(),
        event_id: orderId ?? id,
      };
      const claim = await db.from("academy_team_mail").insert(key);
      if (claim.error) {
        if (claim.error.code !== "23505")
          console.error(
            "Student notification claim failed",
            claim.error.message,
          );
        return;
      }
      const msg = academyMail({
        to,
        subject: (wise
          ? "New student, check Wise: " + name + ", " + amount
          : "New student: " + name + ", " + course
        ).replace(/[\r\n]/g, " "),
        heading: wise ? "Please check Wise" : "You have a new student",
        signed: false,
        paragraphs: [
          wise
            ? "The student reported payment. Access is open while you check the transfer."
            : "The student has joined and the course is open.",
          [
            "Name: " + name,
            "Email: " + email,
            "Country: " + (country || "—"),
            "Course: " + course,
            "Amount: " + amount + " · " + method,
            "Order: " + (orderId ?? "—") + " " + date,
            "Students now: " + (count ?? "—"),
          ].join("\n"),
        ],
        button: { label: wise ? "Money received" : "See the student", url },
        secondaryButton: wise
          ? {
              label: "Not received, close the course",
              url: url.replace("decision=received", "decision=decline"),
            }
          : undefined,
      });
      const sent = await sendTransactionalEmails([msg]);
      if (sent.ok)
        await db
          .from("academy_team_mail")
          .update({ sent_at: new Date().toISOString() })
          .match(key);
      else {
        await db.from("academy_team_mail").delete().match(key);
        console.error("Student notification failed", sent.errors);
      }
    }),
  );
}
