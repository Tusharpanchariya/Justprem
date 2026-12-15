import { NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { signupOtpSchema } from "@/lib/auth/validation";
import { lookupAuthUserStatusByEmail } from "@/lib/auth/accountGuards";
import { sendStudentOtpEmail } from "@/lib/auth/authEmails";
import { checkRateLimit, getClientIp, isRateLimited, recordRateLimitHit } from "@/lib/security/rateLimit";

const RESEND_COOLDOWN_MS = 60_000;

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const parsed = signupOtpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid name and email address." },
        { status: 400 },
      );
    }

    const { fullName, email } = parsed.data;

    // Enforce 60-second resend cooldown per email (without consuming cooldown if delivery fails)
    const cooldown = isRateLimited(`otp-cooldown:${email}`, 1, RESEND_COOLDOWN_MS);
    if (cooldown.limited) {
      return NextResponse.json(
        {
          error: `Please wait ${cooldown.retryAfterSeconds} seconds before requesting another code.`,
          retryAfterSeconds: cooldown.retryAfterSeconds,
        },
        { status: 429 },
      );
    }

    const ipLimit = checkRateLimit(`otp-ip:${ip}`, 12, 10 * 60_000);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: "Too many verification requests. Please wait a few minutes and try again." },
        { status: 429 },
      );
    }

    // Check existing account conflicts safely before sending OTP
    const existing = await lookupAuthUserStatusByEmail(email);
    if (existing) {
      if (existing.providers.includes("google") && !existing.hasPassword) {
        return NextResponse.json(
          {
            error:
              "An account with this email already exists via Google Sign-In. Please continue with Google to log in, and you can set a password from your profile.",
            conflictProvider: "google",
          },
          { status: 409 },
        );
      }

      if (existing.emailConfirmed && existing.hasPassword) {
        return NextResponse.json(
          {
            error: "An account with this email is already registered. Please sign in with your password.",
            conflictProvider: "email",
          },
          { status: 409 },
        );
      }
    }

    // Prefer Supabase Auth OTP generation + JustPrem branded SMTP/Resend delivery so
    // students receive a numeric OTP from JustPrem Academy without hitting Supabase's 2/hr built-in limit.
    let directDeliveryFailure: { smtpError?: string; resendError?: string } | null = null;
    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
        type: "magiclink",
        email,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      const emailOtp = linkData?.properties?.email_otp;
      if (!linkError && emailOtp) {
        const delivery = await sendStudentOtpEmail({ email, fullName, otp: emailOtp });
        if (delivery.sent) {
          recordRateLimitHit(`otp-cooldown:${email}`, RESEND_COOLDOWN_MS);
          return NextResponse.json({
            success: true,
            message: `A ${emailOtp.length}-digit verification code has been sent to your email.`,
            cooldownSeconds: 60,
            otpLength: emailOtp.length,
          });
        }
        directDeliveryFailure = {
          smtpError: delivery.smtpError,
          resendError: delivery.resendError,
        };
      } else if (linkError) {
        console.error("Supabase admin generateLink error, falling back to signInWithOtp:", linkError);
      }
    }

    // Fallback: direct Supabase Auth mailer (bounded so dead Custom SMTP does not stall for 30s)
    const supabase = await createSupabaseServerClient();
    const fallbackResult = await Promise.race([
      supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          data: {
            full_name: fullName,
          },
        },
      }),
      new Promise<{ error: { message: string; status: number } }>((resolve) =>
        setTimeout(() => resolve({ error: { message: "Email provider timed out.", status: 504 } }), 8_000),
      ),
    ]);

    if (fallbackResult.error) {
      console.error("Supabase OTP signup error:", fallbackResult.error, directDeliveryFailure);
      const errStatus = fallbackResult.error.status ?? 500;
      const isUpstreamTimeout =
        errStatus === 504 ||
        errStatus >= 500 ||
        fallbackResult.error.message.toLowerCase().includes("timeout");

      if (isUpstreamTimeout) {
        return NextResponse.json(
          {
            error:
              "Verification email could not be delivered right now because the configured email server rejected login or timed out. Please verify SMTP / Resend settings or try Continue with Google.",
          },
          { status: 503 },
        );
      }

      return NextResponse.json(
        { error: fallbackResult.error.message || "Could not send verification code." },
        { status: errStatus && errStatus >= 400 && errStatus < 500 ? errStatus : 500 },
      );
    }

    recordRateLimitHit(`otp-cooldown:${email}`, RESEND_COOLDOWN_MS);

    return NextResponse.json({
      success: true,
      message: "A verification code has been sent to your email.",
      cooldownSeconds: 60,
    });
  } catch (error) {
    console.error("Signup OTP unexpected error:", error);
    return NextResponse.json({ error: "Unable to start registration right now." }, { status: 500 });
  }
}
