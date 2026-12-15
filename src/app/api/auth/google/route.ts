import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppOrigin, sanitizeNextPath } from "@/lib/auth/validation";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { next?: unknown; link?: unknown };
    const nextPath = sanitizeNextPath(body.next, "/sound-of-devotion/recorded-foundation");
    const origin = getAppOrigin(request);
    const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;

    const supabase = await createSupabaseServerClient();

    // Explicit authenticated identity linking for email/password students adding Google login.
    if (body.link === true) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        return NextResponse.json({ error: "Sign in before linking Google to your account." }, { status: 401 });
      }

      const { data, error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: { redirectTo },
      });

      if (error || !data.url) {
        return NextResponse.json(
          { error: error?.message || "Unable to initiate Google account linking." },
          { status: 400 },
        );
      }

      return NextResponse.json({ url: data.url });
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error || !data.url) {
      return NextResponse.json(
        { error: error?.message || "Unable to start Google Sign-In." },
        { status: 400 },
      );
    }

    return NextResponse.json({ url: data.url });
  } catch (error) {
    console.error("Google OAuth initiation error:", error);
    return NextResponse.json({ error: "Unable to initiate Google authentication." }, { status: 500 });
  }
}

