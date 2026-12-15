import { NextResponse } from "next/server";
import { attachDeviceCookie } from "@/lib/student/deviceSession";
import { resolveStudentAccess, type StudentAccessContext } from "@/lib/student/studentContext";

type AuthorizedStudentContext = Extract<StudentAccessContext, { authorized: true }>;

export async function requireStudentApi(
  request: Request,
  options?: { requireCourseId?: string },
): Promise<
  | { ok: true; ctx: AuthorizedStudentContext }
  | { ok: false; response: NextResponse }
> {
  const ctx = await resolveStudentAccess({ request });

  if (!ctx.authorized) {
    if (ctx.reason === "device_limit_reached") {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error:
              "You have reached your maximum of two active devices. Please sign out from another device before continuing.",
            code: "DEVICE_LIMIT_REACHED",
            manageUrl: "/student/settings?tab=devices&limit=1",
            devices: ctx.devices ?? [],
          },
          { status: 403 },
        ),
      };
    }

    if (ctx.reason === "device_revoked") {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: "This device session was signed out remotely. Please sign in again.",
            code: "DEVICE_REVOKED",
          },
          { status: 401 },
        ),
      };
    }

    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required.", code: "UNAUTHENTICATED" },
        { status: 401 },
      ),
    };
  }

  if (options?.requireCourseId && !ctx.isEnrolledInCourse(options.requireCourseId)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Active course enrollment is required for this resource.", code: "ENROLLMENT_REQUIRED" },
        { status: 403 },
      ),
    };
  }

  return { ok: true, ctx };
}

export function jsonWithDeviceCookie<T>(ctx: AuthorizedStudentContext, body: T, status = 200) {
  const response = NextResponse.json(body, { status });
  if (ctx.newDeviceCookieValue) {
    attachDeviceCookie(response, ctx.newDeviceCookieValue);
  }
  return response;
}
