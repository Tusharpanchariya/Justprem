import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";
import { ensureStudentProfileAndRole, extractAuthProviderInfo } from "@/lib/auth/accountGuards";
import { isLocalhostBypassActive, LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import {
  listStudentDeviceSessions,
  registerOrValidateDeviceForUser,
} from "@/lib/student/deviceSession";

export type StudentProfileSummary = {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  phone: string | null;
  country: string | null;
  preferredLanguage: "en" | "hi" | "es" | "de" | "fr";
  profileCompleted: boolean;
  studentCode: string;
};

export type StudentAccessContext =
  | {
      authorized: true;
      mode: "local_preview" | "authenticated";
      userId: string;
      profile: StudentProfileSummary;
      roles: string[];
      enrolledCourseIds: string[];
      isEnrolledInCourse: (courseId: string) => boolean;
      deviceSessionId: string | null;
      deviceCount: number;
      newDeviceCookieValue?: string;
      authInfo: {
        providers: string[];
        hasGoogle: boolean;
        hasEmailPassword: boolean;
        emailVerified: boolean;
      };
    }
  | {
      authorized: false;
      reason: "unauthenticated" | "device_limit_reached" | "device_revoked";
      userId?: string;
      email?: string;
      devices?: Awaited<ReturnType<typeof listStudentDeviceSessions>>;
    };

function buildStudentCode(userId: string) {
  return `JP-${userId.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}

export async function resolveStudentAccess(options?: {
  request?: Request | null;
  requireEnrollmentCourseId?: string;
  allowUnenrolledAuthenticated?: boolean;
}): Promise<StudentAccessContext> {
  const { supabase, user, roles } = await getAuthenticatedStudent();

  if (!user) {
    const localBypass = await isLocalhostBypassActive(options?.request);
    if (localBypass) {
      return {
        authorized: true,
        mode: "local_preview",
        userId: LOCAL_TEST_USER_ID,
        profile: {
          id: LOCAL_TEST_USER_ID,
          fullName: "Prem (Localhost Preview)",
          email: "preview@justprem.local",
          avatarUrl: null,
          phone: null,
          country: "India",
          preferredLanguage: "en",
          profileCompleted: true,
          studentCode: "JP-LOCAL108",
        },
        roles: ["student"],
        enrolledCourseIds: ["recorded-bhakti-foundation"],
        isEnrolledInCourse: (courseId: string) => courseId === "recorded-bhakti-foundation",
        deviceSessionId: "local-preview-device",
        deviceCount: 1,
        authInfo: {
          providers: ["preview"],
          hasGoogle: false,
          hasEmailPassword: true,
          emailVerified: true,
        },
      };
    }

    return { authorized: false, reason: "unauthenticated" };
  }

  const admin = createSupabaseAdminClient();
  const db = admin ?? supabase;

  // Run device check, profile read, enrollment check, and localhost flag concurrently
  const [deviceCheck, { data: profileRow }, { data: enrollmentRows }, localBypass] = await Promise.all([
    registerOrValidateDeviceForUser({
      userId: user.id,
      request: options?.request,
      createIfMissing: true,
    }),
    db
      .from("profiles")
      .select("id, full_name, email, avatar_url, phone, country, preferred_language, profile_completed")
      .eq("id", user.id)
      .maybeSingle(),
    db
      .from("course_enrollments")
      .select("course_id, status")
      .eq("user_id", user.id)
      .eq("status", "active"),
    isLocalhostBypassActive(options?.request),
  ]);

  if (!deviceCheck.allowed) {
    const devices = await listStudentDeviceSessions(user.id, deviceCheck.identifier);
    return {
      authorized: false,
      reason: deviceCheck.reason === "session_revoked" ? "device_revoked" : "device_limit_reached",
      userId: user.id,
      email: user.email || undefined,
      devices,
    };
  }

  // Only backfill profile/role rows if missing (avoids extra DB writes on every request)
  if (!profileRow) {
    await ensureStudentProfileAndRole(supabase, user);
  }

  const enrolledIds = (enrollmentRows ?? []).map((row) => String(row.course_id));
  if (localBypass && !enrolledIds.includes("recorded-bhakti-foundation")) {
    enrolledIds.push("recorded-bhakti-foundation");
  }

  return {
    authorized: true,
    mode: localBypass ? "local_preview" : "authenticated",
    userId: user.id,
    profile: {
      id: user.id,
      fullName: profileRow?.full_name || user.email?.split("@")[0] || "Student",
      email: profileRow?.email || user.email || "",
      avatarUrl: profileRow?.avatar_url || null,
      phone: profileRow?.phone || null,
      country: profileRow?.country || null,
      preferredLanguage: (profileRow?.preferred_language as "en" | "hi" | "es" | "de" | "fr") || "en",
      profileCompleted: Boolean(profileRow?.profile_completed),
      studentCode: buildStudentCode(user.id),
    },
    roles: roles.length > 0 ? roles : ["student"],
    enrolledCourseIds: enrolledIds,
    isEnrolledInCourse: (courseId: string) => enrolledIds.includes(courseId),
    deviceSessionId: deviceCheck.sessionId,
    deviceCount: deviceCheck.activeCount,
    newDeviceCookieValue: deviceCheck.newCookieValue,
    authInfo: extractAuthProviderInfo(user),
  };
}
