import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { verifyOtpSchema } from "@/lib/auth/validation";
import { ensureStudentProfileAndRole } from "@/lib/auth/accountGuards";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { attachDeviceCookie, registerOrValidateDeviceForUser } from "@/lib/student/deviceSession";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid email and numeric verification code." },
        { status: 400 },
      );
    }

    const { email, otp, fullName } = parsed.data;

    // Protect against OTP brute-force guessing
    const attemptLimit = checkRateLimit(`verify-otp:${email}:${ip}`, 8, 10 * 60_000);
    if (!attemptLimit.allowed) {
      return NextResponse.json(
        {
          error: `Too many incorrect attempts. Please wait ${attemptLimit.retryAfterSeconds} seconds or request a new code.`,
        },
        { status: 429 },
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: otp,
      type: "email",
    });

    if (error || !data.user) {
      const msg = error?.message?.toLowerCase() || "";
      const friendly = msg.includes("expired")
        ? "This verification code has expired. Please request a new verification code."
        : "The verification code is invalid or expired. Please check your email and try again.";
      return NextResponse.json({ error: friendly }, { status: 400 });
    }

    await ensureStudentProfileAndRole(supabase, data.user, fullName);

    const deviceCheck = await registerOrValidateDeviceForUser({
      userId: data.user.id,
      request,
      createIfMissing: true,
      rotateIfRevoked: true,
      signingIn: true,
    });

    const response = NextResponse.json({
      success: true,
      emailVerified: true,
      userId: data.user.id,
      email: data.user.email,
      nextStep: "set_password",
      deviceLimitReached: !deviceCheck.allowed,
    });
    if (deviceCheck.allowed && deviceCheck.newCookieValue) {
      attachDeviceCookie(response, deviceCheck.newCookieValue);
    }
    return response;
  } catch (error) {
    console.error("Verify OTP error:", error);
    return NextResponse.json({ error: "Unable to verify code right now." }, { status: 500 });
  }
}

