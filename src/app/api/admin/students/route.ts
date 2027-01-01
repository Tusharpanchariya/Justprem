import { after, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { closeCourse, grantCourse, sendWelcome, type AccessSource } from "@/lib/academy/access";
import { openInstallments } from "@/lib/academy/installmentPlan";
import { confirmBankTransfer, openWaitingOrders, waitingOrders } from "@/lib/academy/orders";
import { recheckPaymentsNowAndThen } from "@/lib/academy/recheckPayments";
import { ACCESS_REASONS } from "@/lib/academy/reasons";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import type { OrderSnapshot } from "@/lib/checkoutConsent";
import { COURSES } from "@/lib/coursePricing";
import { recentLogins } from "@/lib/student/recentLogins";
import { studentPeople } from "@/lib/student/studentPeople";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

const courseId = z.string().refine((id) => Object.hasOwn(COURSES, id));
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("give"), emails: z.array(z.string().trim().toLowerCase().max(254)).min(1).max(20), courseId, reason: z.enum(Object.keys(ACCESS_REASONS) as [string, ...string[]]), note: z.string().trim().max(300).default("") }),
  z.object({ action: z.enum(["resend", "remove", "reopen", "clear_devices"]), userId: z.uuid(), courseId }),
  z.object({ action: z.literal("all_lessons"), userId: z.uuid(), courseId, open: z.boolean() }),
  z.object({action:z.literal("review_wise"),orderId:z.uuid(),received:z.boolean()}),
  z.object({ action: z.literal("transfer"), orderId: z.uuid() }),
  z.object({ action: z.literal("open_paid") }),
]);

type EnrolmentRow = {
  id: string; user_id: string; course_id: string; status: string; source: AccessSource | null; reason: string | null; order_id: string | null;
  enrolled_at: string; welcome_sent_at: string | null; signed_in_at: string | null; all_lessons_open: boolean;
};

/** Reads rows in parts, because the ids travel in the address of the request. */
async function inParts<T>(ids: string[], read: (part: string[]) => PromiseLike<{ data: T[] | null }>) {
  const parts = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, index * 100 + 100));
  return (await Promise.all(parts.map(read))).flatMap((part) => part.data ?? []);
}

async function listStudents(admin: SupabaseClient) {
  const { data, error } = await admin
    .from("course_enrollments")
    .select("id,user_id,course_id,status,source,reason,order_id,enrolled_at,welcome_sent_at,signed_in_at,all_lessons_open")
    .order("enrolled_at", { ascending: false })
    .limit(5000);
  if (error) return null;
  const rows = data as EnrolmentRow[];
  const orderIds = [...new Set(rows.flatMap((row) => (row.order_id && row.source === "paid" ? [row.order_id] : [])))];
  const [people, orders, devices] = await Promise.all([
    studentPeople(admin, rows.map((row) => row.user_id)),
    inParts(orderIds, (part) => admin.from("checkout_orders").select("id,order_snapshot,currency,order_total").in("id", part)),
    inParts([...new Set(rows.map((row) => row.user_id))], (part) => admin.from("user_device_sessions").select("user_id").in("user_id", part)),
  ]);
  const rupees = new Map(orders.filter(order => order.currency === "INR").map(order => [order.id as string, Number(order.order_total)]));
  const prices = new Map(orders.map((order) => [order.id as string, (order.order_snapshot as OrderSnapshot | null)?.items ?? []]));
  // A device means that the student has signed in, in whatever way.
  const seen = new Set(devices.map((device) => device.user_id as string));
  return rows.map((row) => ({
    enrollmentId: row.id,
    paidINR: rupees.get(row.order_id ?? ""),
    userId: row.user_id,
    ...(people.get(row.user_id) ?? { name: "", email: "" }),
    courseId: row.course_id,
    source: row.source ?? "team",
    price: row.order_id ? (prices.get(row.order_id)?.find((item) => item.id === row.course_id)?.priceEUR ?? null) : null,
    reason: row.reason,
    status: row.status !== "active" ? "closed" : row.signed_in_at || seen.has(row.user_id) ? "active" : row.welcome_sent_at ? "sent" : "open",
    since: row.enrolled_at,
    allLessonsOpen: row.all_lessons_open,
  }));
}

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  after(recheckPaymentsNowAndThen);
  const [students, waiting, installments, logins] = await Promise.all([
    listStudents(admin),
    waitingOrders(admin),
    openInstallments(admin).catch((error) => {
      console.error("Installments:", error);
      return [];
    }),
    recentLogins(admin),
  ]);
  if (!students) return NextResponse.json({ error: "The students could not be loaded. Has the new SQL file been run?" }, { status: 503 });
  return NextResponse.json({ students, ...waiting, installments, logins });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please check what you filled in." }, { status: 400 });
  const input = parsed.data;

  try {
    if (input.action === "give") {
      const reason = ACCESS_REASONS[input.reason];
      const give = async (email: string) => {
        if (!z.email().safeParse(email).success) return { email, said: "This is not an email address." };
        try {
          const granted = await grantCourse(admin, { email, courseId: input.courseId, source: reason.source, reason: [reason.label, input.note].filter(Boolean).join(": "), grantedBy: guard.adminIdentity.userId ?? "admin key" });
          if (granted.already) return { email, said: "Has this course already. No email was sent." };
          return { email, said: granted.emailSent ? "Open, and the email is sent." : "Open, but the email could not be sent. Press Resend in the list." };
        } catch (error) {
          console.error("Access by email:", error);
          return { email, said: "This did not work. Please try again." };
        }
      };
      const results: { email: string; said: string }[] = [];
      const emails = [...new Set(input.emails)];
      for (let start = 0; start < emails.length; start += 5) results.push(...(await Promise.all(emails.slice(start, start + 5).map(give))));
      return NextResponse.json({ results, notice: "" });
    }
    if(input.action==="review_wise"){
      if(guard.adminIdentity.authMethod!=="supabase_admin")return NextResponse.json({error:"Sign in as an administrator to review Wise transfers."},{status:403});
      const {data,error}=await admin.rpc("review_course_transfer",{p_order:input.orderId,p_received:input.received});
      if(error||!data)return NextResponse.json({error:"This order is no longer awaiting review. Refresh and check its status."},{status:409});
      return NextResponse.json({notice:input.received?"Payment confirmed.":"Course closed. Progress retained."});
    }
    if (input.action === "transfer") {
      const opened = await confirmBankTransfer(admin, input.orderId);
      return NextResponse.json({ notice: opened.length ? "The course is open." : "This order was changed already. Please load the page again." });
    }
    if (input.action === "open_paid") {
      const { opened, failed, left } = await openWaitingOrders(admin);
      return NextResponse.json({ left: opened ? left : 0, notice: `${opened} ${opened === 1 ? "order is" : "orders are"} open.${failed ? ` ${failed} did not work, please look at the server log.` : ""}` });
    }
    if (input.action === "all_lessons") {
      const { error } = await admin.from("course_enrollments").update({ all_lessons_open: input.open }).eq("user_id", input.userId).eq("course_id", input.courseId);
      return error ? NextResponse.json({ error: "This could not be saved." }, { status: 500 }) : NextResponse.json({ notice: input.open ? "All lessons are open for this student." : "The lessons open one after the other again." });
    }
    if (input.action === "resend") {
      return (await sendWelcome(admin, input.userId, input.courseId, true))
        ? NextResponse.json({ notice: "The welcome email is sent, with a fresh link." })
        : NextResponse.json({ error: "The email could not be sent." }, { status: 502 });
    }
    if (input.action === "remove") {
      return (await closeCourse(admin, input.userId, input.courseId))
        ? NextResponse.json({ notice: "The course is closed. The account and the progress are kept." })
        : NextResponse.json({ error: "The course could not be closed." }, { status: 500 });
    }
    if (input.action === "reopen") {
      const { error } = await admin.from("course_enrollments").update({ status: "active" }).eq("user_id", input.userId).eq("course_id", input.courseId);
      return error ? NextResponse.json({ error: "The course could not be opened." }, { status: 500 }) : NextResponse.json({ notice: "The course is open again." });
    }
    const { error } = await admin.from("user_device_sessions").update({ status: "revoked", revoked_at: new Date().toISOString() }).eq("user_id", input.userId).eq("status", "active");
    return error ? NextResponse.json({ error: "The devices could not be cleared." }, { status: 500 }) : NextResponse.json({ notice: "The devices are cleared. The student can sign in on new ones." });
  } catch (error) {
    console.error("Admin students:", error);
    return NextResponse.json({ error: "This did not work. Please try again." }, { status: 500 });
  }
}
