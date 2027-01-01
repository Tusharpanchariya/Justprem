import { getAcademySettings } from "@/lib/academySettings";
export async function GET() {
  const { upiINR, wiseUrl, upiId } = await getAcademySettings();
  return Response.json({ upiINR, wiseUrl, upiByHand: Boolean(upiId) });
}
