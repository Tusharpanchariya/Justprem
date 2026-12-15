import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { extractAuthProviderInfo } from "@/lib/auth/accountGuards";
import { passwordSchema } from "@/lib/auth/validation";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional(),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid password input." },
        { status: 400 },
      );
    }

    const { hasEmailPassword } = extractAuthProviderInfo(user);
    if (hasEmailPassword) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to set a new password." },
          { status: 400 },
        );
      }

      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: parsed.data.currentPassword,
      });

      if (verifyError) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 403 });
      }
    }

    const existingMeta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const { error: updateError } = await supabase.auth.updateUser({
      password: parsed.data.newPassword,
      data: {
        ...existingMeta,
        password_set: true,
      },
    });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message || "Could not update password." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: hasEmailPassword
        ? "Password updated successfully."
        : "Email & password login credential added to your account.",
    });
  } catch (error) {
    console.error("POST /api/student/change-password error:", error);
    return NextResponse.json({ error: "Unable to update password." }, { status: 500 });
  }
}

