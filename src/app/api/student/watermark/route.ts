import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";

/** The student's own name and email, shown lightly over lessons and PDFs. */
export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { fullName, email } = auth.ctx.profile;
  return jsonWithDeviceCookie(auth.ctx, { text: [fullName, email].filter(Boolean).join(" · ") });
}
