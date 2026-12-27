import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { ensureStudentProfileAndRole, extractAuthProviderInfo } from "@/lib/auth/accountGuards";
import { updateProfileSchema } from "@/lib/auth/validation";

export async function GET() {
  try {
    const { supabase, user, roles } = await getAuthenticatedStudent();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const readProfile = () =>
      supabase
        .from("profiles")
        .select("id, full_name, email, avatar_url, phone, country, preferred_language, profile_completed, created_at, updated_at")
        .eq("id", user.id)
        .maybeSingle();
    const [found, { data: enrollments }] = await Promise.all([
      readProfile(),
      supabase
        .from("course_enrollments")
        .select("id, course_id, status, enrolled_at")
        .eq("user_id", user.id)
        .order("enrolled_at", { ascending: false }),
    ]);
    let { data: profile, error: profileError } = found;
    if ((!profile && !profileError) || roles.length === 0) {
      await ensureStudentProfileAndRole(supabase, user);
      ({ data: profile, error: profileError } = await readProfile());
    }

    if (profileError || !profile) {
      return NextResponse.json({ error: "Could not load student profile." }, { status: 500 });
    }

    return NextResponse.json({
      profile,
      roles: roles.length > 0 ? roles : ["student"],
      auth: extractAuthProviderInfo(user),
      enrollments: enrollments ?? [],
    });
  } catch (error) {
    console.error("GET /api/student/profile error:", error);
    return NextResponse.json({ error: "Unable to load profile." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedStudent();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details." },
        { status: 400 },
      );
    }

    const { fullName, phone, country, preferredLanguage, profileCompleted } = parsed.data;

    const updates: Record<string, unknown> = {};
    if (fullName !== undefined) updates.full_name = fullName;
    if (phone !== undefined) updates.phone = phone || null;
    if (country !== undefined) updates.country = country || null;
    if (preferredLanguage !== undefined) updates.preferred_language = preferredLanguage;
    if (profileCompleted !== undefined) updates.profile_completed = profileCompleted;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No profile changes were provided." }, { status: 400 });
    }

    const { data: updatedProfile, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select("id, full_name, email, avatar_url, phone, country, preferred_language, profile_completed, created_at, updated_at")
      .single();

    if (error || !updatedProfile) {
      console.error("PATCH /api/student/profile error:", error);
      return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
    }

    if (fullName !== undefined) {
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      await supabase.auth.updateUser({
        data: { ...meta, full_name: fullName },
      });
    }

    return NextResponse.json({ success: true, profile: updatedProfile });
  } catch (error) {
    console.error("PATCH /api/student/profile unexpected error:", error);
    return NextResponse.json({ error: "Unable to update profile." }, { status: 500 });
  }
}

