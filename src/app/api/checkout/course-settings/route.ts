import { getAcademySettings } from "@/lib/academySettings";
export async function GET() {
  const { upiINR, wiseUrl } = await getAcademySettings();
  return Response.json({ upiINR, wiseUrl });
}
