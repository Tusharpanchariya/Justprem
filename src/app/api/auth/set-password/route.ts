import { welcomeRegisteredStudent } from "@/lib/auth/accountWelcome";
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
        { error: "Please verify your email or sign in before setting a password." },
        { status: 401 },
      );
    }

    if (!user.email_confirmed_at) {
      return NextResponse.json(
        { error: "Your email must be verified before creating a password." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = setPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please enter a valid matching password." },
        { status: 400 },
      );
    }

    const { password, fullName } = parsed.data;
    const existingMeta = (user.user_metadata ?? {}) as Record<string, unknown>;

    const { data: updated, error: updateError } = await supabase.auth.updateUser({
      password,
      data: {
        ...existingMeta,
        ...(fullName ? { full_name: fullName } : {}),
        password_set: true,
      },
    });

    if (updateError || !updated.user) {
      return NextResponse.json(
        { error: updateError?.message || "Could not save your password." },
        { status: 400 },
      );
    }

    await ensureStudentProfileAndRole(supabase, updated.user, fullName);

    if (user.email && !existingMeta.password_set && !user.app_metadata?.made_by && user.app_metadata?.provider === "email") {
      const name = fullName || (typeof existingMeta.full_name === "string" ? existingMeta.full_name : undefined);
      await welcomeRegisteredStudent(user.id, user.email, name).catch((error) => {
        console.error("Account activated, welcome notification failed", error);
      });
    }

    return NextResponse.json({
      success: true,
      message: "Password saved and student account activated.",
      userId: updated.user.id,
    });
  } catch (error) {
    console.error("Set password error:", error);
    return NextResponse.json({ error: "Unable to set password right now." }, { status: 500 });
  }
}

