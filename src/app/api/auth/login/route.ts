import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/auth/validation";
import { ensureStudentProfileAndRole, lookupAuthUserStatusByEmail } from "@/lib/auth/accountGuards";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import {
  attachDeviceCookie,
  listStudentDeviceSessions,
  registerOrValidateDeviceForUser,
  deviceLimitText,
  getMaxStudentDevices,
} from "@/lib/student/deviceSession";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter your email and password." },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;

    const rate = checkRateLimit(`login:${email}:${ip}`, 10, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Try again in ${rate.retryAfterSeconds} seconds.` },
        { status: 429 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      const existing = await lookupAuthUserStatusByEmail(email);
      if (existing && existing.providers.includes("google") && !existing.hasPassword) {
        return NextResponse.json(
          {
            error:
              "This account uses Google Sign-In and does not have a password yet. Click Continue with Google to sign in.",
            conflictProvider: "google",
          },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { error: "Invalid email address or password." },
        { status: 401 },
      );
    }

    if (!data.user.email_confirmed_at) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Please verify your email address before signing in." },
        { status: 403 },
      );
    }

    await ensureStudentProfileAndRole(supabase, data.user);

    const deviceCheck = await registerOrValidateDeviceForUser({
      userId: data.user.id,
      request,
      createIfMissing: true,
      rotateIfRevoked: true,
      signingIn: true,
    });

    if (!deviceCheck.allowed) {
      const devices = await listStudentDeviceSessions(data.user.id, deviceCheck.identifier);
      return NextResponse.json(
        {
          error:
            deviceLimitText(await getMaxStudentDevices()),
          code: "DEVICE_LIMIT_REACHED",
          manageUrl: "/student/settings?tab=devices&limit=1",
          devices,
        },
        { status: 403 },
      );
    }

    const response = NextResponse.json({
      success: true,
      userId: data.user.id,
      email: data.user.email,
    });
    if (deviceCheck.newCookieValue) {
      attachDeviceCookie(response, deviceCheck.newCookieValue);
    }
    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}

