import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { acceptsCourseInterest, COURSE_INTEREST_DETAILS, isCourseComingSoon } from "@/lib/courseAvailability";
import { sendCourseRegistrationConfirmationEmail } from "@/lib/courseInterestEmails";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

export const runtime = "nodejs";

function database() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

export async function POST(request: Request) {
  const db = database();
  if (!db) return NextResponse.json({ error: "Course registration is not configured yet. Please contact JustPrem." }, { status: 503 });
  try {
    const body = await request.json() as { courseId?: unknown; name?: unknown; email?: unknown; phone?: unknown; company?: unknown };
    if (body.company) return NextResponse.json({ success: true });
    if (typeof body.courseId !== "string" || !COURSE_INTEREST_DETAILS[body.courseId] || !acceptsCourseInterest(body.courseId)) {
      return NextResponse.json({ error: "This course is not accepting registrations of interest." }, { status: 400 });
    }
    if (typeof body.name !== "string" || typeof body.email !== "string" || (body.phone !== undefined && typeof body.phone !== "string")) {
      return NextResponse.json({ error: "Please enter your name and a valid email address." }, { status: 400 });
    }
    const name = body.name.trim().replace(/\s+/g, " ");
    const email = body.email.trim().toLowerCase();
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length > 25 || (phone && !/^[+()\d\s.-]{5,25}$/.test(phone))) {
      return NextResponse.json({ error: "Please enter a valid name, email address and phone number." }, { status: 400 });
    }

    // Every request sends two emails, so one address or visitor cannot ask for many.
    if (!checkRateLimit(`course-interest:${email}`, 3, 3_600_000).allowed || !checkRateLimit(`course-interest-ip:${getClientIp(request)}`, 10, 3_600_000).allowed) {
      return NextResponse.json({ error: "Too many registrations. Please try again later." }, { status: 429 });
    }

    const course = COURSE_INTEREST_DETAILS[body.courseId];
    const { error } = await db.from("course_interest_registrations").insert({
      course_id: body.courseId,
      course_name: course.title,
      full_name: name,
      email,
      phone: phone || null,
    });
    if (error?.code === "23505") return NextResponse.json({ success: true, alreadyRegistered: true });

    // The team hears of every request by email, also when the database could not keep it.
    const mail = await sendCourseRegistrationConfirmationEmail({ fullName: name, email, phone, courseName: course.title, circle: !isCourseComingSoon(body.courseId) }).catch((cause: unknown) => {
      console.error("Course interest email failed:", cause);
      return null;
    });
    const emailSent = Boolean(mail?.results[0]?.delivered);
    const teamInformed = Boolean(mail?.results[1]?.delivered);
    if (error && teamInformed) console.error("Course interest was emailed but not stored:", error);
    if (error && !teamInformed) {
      console.error("Course interest registration database error:", error);
      if (error.code === "42P01" || error.code === "PGRST205") {
        return NextResponse.json({ error: "Course registration storage is not set up yet. Please contact JustPrem." }, { status: 503 });
      }
      return NextResponse.json({ error: "We could not save your registration. Please try again." }, { status: 500 });
    }
    return NextResponse.json({ success: true, emailSent });
  } catch (error) {
    console.error("Course interest registration failed:", error);
    return NextResponse.json({ error: "We could not save your registration. Please check your connection and try again." }, { status: 500 });
  }
}
