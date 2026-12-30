import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { sanitizeNextPath } from "@/lib/auth/validation";
import { ensureStudentProfileAndRole } from "@/lib/auth/accountGuards";
import { attachDeviceCookie, registerOrValidateDeviceForUser } from "@/lib/student/deviceSession";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const tokenType = url.searchParams.get("type") as EmailOtpType | null;
  const oauthError = url.searchParams.get("error");
  const oauthErrorDescription = url.searchParams.get("error_description");
  const nextPath = sanitizeNextPath(url.searchParams.get("next"), "/sound-of-devotion/recorded-foundation");

  if (oauthError) {
    const loginUrl = new URL("/auth/login", url.origin);
    loginUrl.searchParams.set("next", nextPath);
    const friendly =
      oauthError === "access_denied"
        ? "Google sign-in was cancelled."
        : oauthErrorDescription || "Google authentication could not be completed.";
    loginUrl.searchParams.set("error", friendly);
    return NextResponse.redirect(loginUrl);
  }

  try {
    const supabase = await createSupabaseServerClient();

    if (tokenHash && tokenType) {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: tokenType,
      });

      if (error || !data.user) {
        const loginUrl = new URL("/auth/login", url.origin);
        loginUrl.searchParams.set("next", nextPath);
        loginUrl.searchParams.set("error", "This recovery or verification link has expired. Please request a new one.");
        return NextResponse.redirect(loginUrl);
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
        return NextResponse.redirect(
          new URL(`/student/settings?tab=devices&limit=1&next=${encodeURIComponent(nextPath)}`, url.origin),
        );
      }

      const response = NextResponse.redirect(new URL(nextPath, url.origin));
      if (deviceCheck.newCookieValue) {
        attachDeviceCookie(response, deviceCheck.newCookieValue);
      }
      return response;
    }

    if (!code) {
      const loginUrl = new URL("/auth/login", url.origin);
      loginUrl.searchParams.set("next", nextPath);
      loginUrl.searchParams.set("error", "Missing authentication code. Please try again.");
      return NextResponse.redirect(loginUrl);
    }

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      const loginUrl = new URL("/auth/login", url.origin);
      loginUrl.searchParams.set("next", nextPath);
      const msg = error?.message?.toLowerCase() || "";
      const friendly =
        msg.includes("identity") || msg.includes("already") || msg.includes("exists")
          ? "An account with this email already exists using another sign-in method. Sign in with your existing method first, then link Google from your profile."
          : "Authentication failed or expired. Please try again.";
      loginUrl.searchParams.set("error", friendly);
      return NextResponse.redirect(loginUrl);
    }

    // Ensure profile and default 'student' role exist cleanly without creating duplicates.
    await ensureStudentProfileAndRole(supabase, data.user);

    const deviceCheck = await registerOrValidateDeviceForUser({
      userId: data.user.id,
      request,
      createIfMissing: true,
      rotateIfRevoked: true,
      signingIn: true,
    });

    if (!deviceCheck.allowed) {
      return NextResponse.redirect(
        new URL(`/student/settings?tab=devices&limit=1&next=${encodeURIComponent(nextPath)}`, url.origin),
      );
    }

    const response = NextResponse.redirect(new URL(nextPath, url.origin));
    if (deviceCheck.newCookieValue) {
      attachDeviceCookie(response, deviceCheck.newCookieValue);
    }
    return response;
  } catch (error) {
    console.error("Auth callback error:", error);
    const loginUrl = new URL("/auth/login", url.origin);
    loginUrl.searchParams.set("next", nextPath);
    loginUrl.searchParams.set("error", "Unable to complete authentication. Please try again.");
    return NextResponse.redirect(loginUrl);
  }
}
