import { NextResponse } from "next/server";
import { z } from "zod";
import { lookupAuthUserStatusByEmail } from "@/lib/auth/accountGuards";
import { sendStudentOtpEmail } from "@/lib/auth/authEmails";
import { emailSchema } from "@/lib/auth/validation";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const FAILED = "We could not send the code just now. Please try again, or continue with Google.";

/**
 * Signs in without a password: a code goes to the email and is typed on the same page.
 * A code and not a link, because a link opens inside the mail app and that counts as one more device.
 */
export async function POST(request: Request) {
  const parsed = z.object({ email: emailSchema }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please type your email address first." }, { status: 400 });
  const { email } = parsed.data;
  const pause = checkRateLimit(`email-code:${email}`, 1, 60_000);
  if (!pause.allowed) return NextResponse.json({ error: `Please wait ${pause.retryAfterSeconds} seconds before asking for another code.` }, { status: 429 });
  if (!checkRateLimit(`email-code-ip:${getClientIp(request)}`, 12, 10 * 60_000).allowed) {
    return NextResponse.json({ error: "Please wait a few minutes and try again." }, { status: 429 });
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: FAILED }, { status: 503 });

  try {
    // Asking for a code never makes a new account, and the answer does not tell whether there is one.
    const account = await lookupAuthUserStatusByEmail(email);
    if (account) {
      const [{ data, error }, { data: profile }] = await Promise.all([
        admin.auth.admin.generateLink({ type: "magiclink", email }),
        admin.from("profiles").select("full_name").eq("id", account.userId).maybeSingle(),
      ]);
      const otp = data?.properties?.email_otp;
      if (error || !otp || !(await sendStudentOtpEmail({ email, fullName: profile?.full_name ?? "", otp, signIn: true })).sent) {
        return NextResponse.json({ error: FAILED }, { status: 502 });
      }
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Email code error:", error);
    return NextResponse.json({ error: FAILED }, { status: 500 });
  }
}
