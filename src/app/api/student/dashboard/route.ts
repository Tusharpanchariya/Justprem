import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { buildDashboardViewModel } from "@/lib/student/viewModels";

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId") || "recorded-bhakti-foundation";

  const payload = await buildDashboardViewModel(ctx, courseId);
  return jsonWithDeviceCookie(ctx, payload);
}
