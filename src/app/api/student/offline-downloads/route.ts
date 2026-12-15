import { NextResponse } from "next/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getOfflineProfileScope } from "@/lib/video/bunnyCdnToken";

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;

  const response = jsonWithDeviceCookie(auth.ctx, {
    profileScope: getOfflineProfileScope(auth.ctx.userId),
    studentName: auth.ctx.profile.fullName,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
