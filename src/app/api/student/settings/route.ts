import { THEME_COLOUR_IDS } from "@/lib/student/themeColours";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getStudentSettingsAndNotifications } from "@/lib/student/studentRepository";
import { isLocalhostHostname, LOCAL_TEST_COOKIE_NAME, LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

const updateSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).optional(),
  colour: z.enum(THEME_COLOUR_IDS).optional(),
  learning_reminders: z.boolean().optional(),
  course_updates: z.boolean().optional(),
  account_notifications: z.boolean().optional(),
  email_notifications: z.boolean().optional(),
  marketing_consent: z.boolean().optional(),
  requestAccountDeletion: z.boolean().optional(),
  markNotificationReadId: z.string().optional(),
  localTestMode: z.enum(["preview", "strict"]).optional(),
});

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const data = await getStudentSettingsAndNotifications(ctx.userId);
  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile: ctx.profile,
    authInfo: ctx.authInfo,
    ...data,
  });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
  }

  // Allow localhost developer to switch between Preview mode (no login) and Strict mode (real auth/device limit testing)
  if (parsed.data.localTestMode) {
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    if (!isLocalhostHostname(host)) {
      return NextResponse.json({ error: "Only available on localhost." }, { status: 403 });
    }
    const res = NextResponse.json({ success: true, localTestMode: parsed.data.localTestMode });
    res.cookies.set(LOCAL_TEST_COOKIE_NAME, parsed.data.localTestMode === "strict" ? "strict" : "preview", {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  }

  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const admin = createSupabaseAdminClient();
  if (!admin || ctx.userId === LOCAL_TEST_USER_ID) {
    return jsonWithDeviceCookie(ctx, { success: true, mode: ctx.mode });
  }

  if (parsed.data.markNotificationReadId) {
    await admin
      .from("notifications")
      .update({ is_read: true })
      .eq("id", parsed.data.markNotificationReadId)
      .eq("user_id", ctx.userId);
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  const updateFields: Record<string, unknown> = {
    user_id: ctx.userId,
    updated_at: new Date().toISOString(),
  };

  if (parsed.data.theme !== undefined) updateFields.theme = parsed.data.theme;
  if (parsed.data.colour !== undefined) updateFields.colour = parsed.data.colour;
  if (parsed.data.learning_reminders !== undefined) updateFields.learning_reminders = parsed.data.learning_reminders;
  if (parsed.data.course_updates !== undefined) updateFields.course_updates = parsed.data.course_updates;
  if (parsed.data.account_notifications !== undefined) updateFields.account_notifications = parsed.data.account_notifications;
  if (parsed.data.email_notifications !== undefined) updateFields.email_notifications = parsed.data.email_notifications;
  if (parsed.data.marketing_consent !== undefined) updateFields.marketing_consent = parsed.data.marketing_consent;
  if (parsed.data.requestAccountDeletion) {
    updateFields.deletion_requested_at = new Date().toISOString();
  }

  const { data, error } = await admin
    .from("student_settings")
    .upsert(updateFields, { onConflict: "user_id" })
    .select()
    .maybeSingle();

  if (error) {
    console.error("Update student settings error:", error);
    return NextResponse.json({ error: "Unable to save settings." }, { status: 500 });
  }

  return jsonWithDeviceCookie(ctx, { success: true, settings: data });
}
