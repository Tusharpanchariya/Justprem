import { NextResponse } from "next/server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { forgotPasswordSchema, getAppOrigin } from "@/lib/auth/validation";
import { sendStudentPasswordResetEmail } from "@/lib/auth/authEmails";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid email address." },
        { status: 400 },
      );
    }

    const { email } = parsed.data;
    const rate = checkRateLimit(`forgot:${email}:${ip}`, 4, 15 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rate.retryAfterSeconds} seconds before requesting another reset email.` },
        { status: 429 },
      );
    }

    const origin = getAppOrigin(request);
    const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent("/auth/reset-password")}`;

    const admin = createSupabaseAdminClient();
    if (admin) {
      const { data, error } = await admin.auth.admin.generateLink({
        type: "recovery",
        email,
        options: { redirectTo },
      });

      const hashedToken = data?.properties?.hashed_token;
      if (!error && hashedToken) {
        const resetUrl = `${origin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=recovery&next=${encodeURIComponent("/auth/reset-password")}`;
        const delivery = await sendStudentPasswordResetEmail({ email, resetUrl });
        if (delivery.sent) {
          return NextResponse.json({
            success: true,
            message: "If an account exists for that email, a password reset link has been sent.",
          });
        }
      }
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) {
      console.error("Forgot password error:", error);
    }

    // Do not leak whether an email is registered on password reset requests.
    return NextResponse.json({
      success: true,
      message: "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (error) {
    console.error("Forgot password unexpected error:", error);
    return NextResponse.json({ error: "Unable to send password reset email." }, { status: 500 });
  }
}
