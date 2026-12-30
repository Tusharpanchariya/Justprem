import { NextResponse } from "next/server";
import { z } from "zod";
import { linkFingerprint, sendWelcome, signInDevice, signInStudent, withDevice } from "@/lib/academy/access";
import { courseHome } from "@/lib/academy/courseHome";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";
import { TEAM_EMAIL } from "@/lib/teamEmail";

export const maxDuration = 30;

const schema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{40,64}$/), again: z.boolean().optional() });
const UNKNOWN = `This link does not work. Please sign in, or write to us at ${TEAM_EMAIL} and we will help you.`;

/** The personal link of a welcome email: signs in, or sends a fresh link when the old one has ended. */
export async function POST(request: Request) {
  if (!checkRateLimit(`access-open:${getClientIp(request)}`, 30, 10 * 60_000).allowed) {
    return NextResponse.json({ error: "Please wait a few minutes and try again." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  const admin = createSupabaseAdminClient();
  if (!parsed.success || !admin) return NextResponse.json({ error: UNKNOWN }, { status: 400 });

  const fingerprint = linkFingerprint(parsed.data.token);
  const { data: link } = await admin.from("course_access_links").select("user_id,course_id,expires_at").eq("token_hash", fingerprint).maybeSingle();
  if (!link) return NextResponse.json({ error: UNKNOWN }, { status: 404 });

  // Someone who is signed in already, on this device, just goes on.
  const { user } = await getAuthenticatedStudent();
  if (user?.id === link.user_id) {
    const here = await signInDevice(link.user_id, courseHome(link.course_id), request);
    return withDevice(NextResponse.json({ next: here.next }), here);
  }

  if (Date.parse(link.expires_at) < Date.now()) {
    if (!parsed.data.again) return NextResponse.json({ ended: true });
    if (!checkRateLimit(`access-again:${fingerprint}`, 2, 60 * 60_000).allowed) return NextResponse.json({ sent: true });
    return (await sendWelcome(admin, link.user_id, link.course_id, true)) ? NextResponse.json({ sent: true }) : NextResponse.json({ error: UNKNOWN }, { status: 502 });
  }

  const signedIn = await signInStudent(admin, link.user_id, link.course_id, request).catch(() => null);
  if (!signedIn) return NextResponse.json({ error: "We could not sign you in just now. Please try again in a moment." }, { status: 502 });
  await admin.from("course_access_links").update({ last_used_at: new Date().toISOString() }).eq("token_hash", fingerprint);
  return withDevice(NextResponse.json({ next: signedIn.next }), signedIn);
}
