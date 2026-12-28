import { NextResponse } from "next/server";
import { academySettingsSchema, getCourseSettings, readAcademySettings, saveAcademySettings } from "@/lib/academySettings";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import { LEVEL_1_ID, LEVEL_2_ID } from "@/lib/coursePricing";

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const settings = await readAcademySettings();
  // Every course shows its values, also those that nobody has changed yet.
  const courses = Object.fromEntries(await Promise.all([LEVEL_1_ID, LEVEL_2_ID].map(async (id) => [id, await getCourseSettings(id, settings)])));
  return NextResponse.json({ settings: { ...settings, courses } });
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;
  const parsed = academySettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the prices, Wise link, addresses and course settings." }, { status: 400 });
  return (await saveAcademySettings(parsed.data))
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "The settings could not be saved. Has the new SQL file been run?" }, { status: 503 });
}
