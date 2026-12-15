import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { setPasswordSchema } from "@/lib/auth/validation";
import { ensureStudentProfileAndRole } from "@/lib/auth/accountGuards";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Your password reset session is invalid or expired. Please request a new reset link." },
        { status: 401 },
      );
    }

    const body = await request.json();
    const parsed = setPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid matching password." },
        { status: 400 },
      );
    }

    const existingMeta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const { data, error } = await supabase.auth.updateUser({
      password: parsed.data.password,
      data: {
        ...existingMeta,
        password_set: true,
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Could not update your password." },
        { status: 400 },
      );
    }

    await ensureStudentProfileAndRole(supabase, data.user);

    return NextResponse.json({
      success: true,
      message: "Your password has been updated.",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json({ error: "Unable to reset password right now." }, { status: 500 });
  }
}

