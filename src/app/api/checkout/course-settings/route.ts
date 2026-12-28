import { getAcademySettings } from "@/lib/academySettings";
export async function GET() {
  const { upiINR, paypalEUR, wiseUrl } = await getAcademySettings();
  return Response.json({ upiINR, paypalEUR, wiseUrl });
}
