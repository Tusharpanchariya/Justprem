import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { COURSE_INTEREST_DETAILS } from "@/lib/courseAvailability";
import { sendCourseLaunchEmail } from "@/lib/courseInterestEmails";
import { resolveAdminEmail } from "@/lib/mailer";

export const runtime = "nodejs";

type RegistrationRow = {
  id: string;
  course_id: string;
  course_name: string;
  full_name: string;
  email: string;
  phone: string | null;
  experience_note?: string | null;
  confirmation_sent_at?: string | null;
  launch_notified_at?: string | null;
  created_at: string;
};

function getServiceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function fetchRegistrations(db: NonNullable<ReturnType<typeof getServiceDb>>, courseId?: string) {
  let query = db
    .from("course_interest_registrations")
    .select("id,course_id,course_name,full_name,email,phone,experience_note,confirmation_sent_at,launch_notified_at,created_at")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (courseId && courseId !== "all") {
    query = query.eq("course_id", courseId);
  }

  const { data, error } = await query;

  if (!error) {
    return (data ?? []) as RegistrationRow[];
  }

  // Backward compatibility if extended columns aren't added in Supabase yet
  if (error.code === "42703" || error.code === "PGRST204") {
    let fallbackQuery = db
      .from("course_interest_registrations")
      .select("id,course_id,course_name,full_name,email,phone,created_at")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (courseId && courseId !== "all") {
      fallbackQuery = fallbackQuery.eq("course_id", courseId);
    }
    const retry = await fallbackQuery;
    if (retry.error) {
      throw new Error(retry.error.message || "Could not fetch course registrations.");
    }
    return (retry.data ?? []) as RegistrationRow[];
  }

  throw new Error(error.message || "Could not fetch course registrations.");
}

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const db = getServiceDb();
  if (!db) {
    return NextResponse.json({ error: "Supabase service credentials are missing." }, { status: 503 });
  }

  try {
    const url = new URL(request.url);
    const courseId = url.searchParams.get("courseId")?.trim() || "all";
    const registrations = await fetchRegistrations(db, courseId);

    const notifiedCount = registrations.filter((r) => Boolean(r.launch_notified_at)).length;
    const unnotifiedCount = registrations.length - notifiedCount;

    return NextResponse.json({
      summary: {
        total: registrations.length,
        notifiedCount,
        unnotifiedCount,
      },
      registrations,
      adminEmail: resolveAdminEmail(),
    });
  } catch (error) {
    console.error("GET /api/admin/course-launch error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load course registrations." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  const db = getServiceDb();
  if (!db) {
    return NextResponse.json({ error: "Supabase service credentials are missing." }, { status: 503 });
  }

  try {
    const body = (await request.json()) as {
      action?: "test" | "launch_notify";
      courseId?: string;
      launchSubject?: string;
      launchHeadline?: string;
      launchMessage?: string;
      courseUrl?: string;
      testEmail?: string;
      includeAlreadyNotified?: boolean;
    };

    const courseId = body.courseId && body.courseId !== "all" ? body.courseId : "recorded-bhakti-foundation";
    const courseDetails = COURSE_INTEREST_DETAILS[courseId] || COURSE_INTEREST_DETAILS["recorded-bhakti-foundation"];
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://justpremstore.shop").replace(/\/+$/, "");

    const subject =
      body.launchSubject?.trim() ||
      `Now Open: ${courseDetails.title}`;
    const headline =
      body.launchHeadline?.trim() ||
      "The JustPrem Harmonium Course is officially live.";
    const message =
      body.launchMessage?.trim() ||
      "Thank you for waiting patiently and staying connected with JustPrem. Our Harmonium Course is now open for enrollment, including video lessons and printable study guides.";
    const courseUrl = body.courseUrl?.trim() || `${siteUrl}${courseDetails.route}`;

    if (body.action === "test") {
      const targetEmail = (body.testEmail?.trim() || resolveAdminEmail()).toLowerCase();
      const summary = await sendCourseLaunchEmail({
        fullName: "Admin Preview",
        email: targetEmail,
        courseName: courseDetails.title,
        subject: `[TEST] ${subject}`,
        headline,
        message,
        courseUrl,
      });

      const delivered = Boolean(summary.results?.[0]?.delivered);
      if (!delivered) {
        return NextResponse.json(
          { error: summary.errors.join("; ") || "Preview email could not be sent." },
          { status: 500 },
        );
      }

      return NextResponse.json({ ok: true, sentTo: targetEmail });
    }

    if (body.action === "launch_notify") {
      const filterCourse = body.courseId === "all" ? "all" : courseId;
      const rows = await fetchRegistrations(db, filterCourse);
      const targets = body.includeAlreadyNotified
        ? rows
        : rows.filter((row) => !row.launch_notified_at);

      if (targets.length === 0) {
        return NextResponse.json({
          ok: true,
          totalTargeted: 0,
          sentCount: 0,
          failedCount: 0,
          failures: [],
          message: "Everyone on this registration list has already been notified.",
        });
      }

      let sentCount = 0;
      const failures: Array<{ email: string; error: string }> = [];

      for (const row of targets) {
        try {
          const summary = await sendCourseLaunchEmail({
            fullName: row.full_name,
            email: row.email,
            courseName: row.course_name || courseDetails.title,
            subject,
            headline,
            message,
            courseUrl,
          });
          if (summary.results?.[0]?.delivered) {
            sentCount++;
            try {
              await db
                .from("course_interest_registrations")
                .update({ launch_notified_at: new Date().toISOString() })
                .eq("id", row.id);
            } catch {
              // ignore if optional column not migrated yet
            }
          } else {
            failures.push({ email: row.email, error: summary.errors.join("; ") || "Delivery failed" });
          }
        } catch (err) {
          failures.push({ email: row.email, error: err instanceof Error ? err.message : "Delivery failed" });
        }
      }

      return NextResponse.json({
        ok: true,
        totalTargeted: targets.length,
        sentCount,
        failedCount: failures.length,
        failures,
      });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/course-launch error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Launch notification request failed." },
      { status: 500 },
    );
  }
}
