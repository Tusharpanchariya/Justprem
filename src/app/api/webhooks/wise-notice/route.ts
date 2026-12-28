import { NextResponse } from "next/server";
import { handleNotice, verifiedNotice } from "@/lib/academy/wiseNotice";
import { checkRateLimit, getClientIp } from "@/lib/security/rateLimit";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_LENGTH = 400_000;
const MAX_AGE_MS = 7 * 86_400_000;

/**
 * The script in the connect@justprem.in mailbox sends each payment email from Wise here, unchanged.
 * There is no password to share: Wise's own signature on the email is the proof.
 */
export async function POST(request: Request) {
  if (!checkRateLimit(`wise-notice:${getClientIp(request)}`, 60, 600_000).allowed) return NextResponse.json({ error: "Too many messages." }, { status: 429 });
  const raw = await request.text();
  if (!raw || raw.length > MAX_LENGTH) return NextResponse.json({ error: "This is not a payment email." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "The database is not connected." }, { status: 503 });
  try {
    const notice = await verifiedNotice(raw);
    if (!notice) return NextResponse.json({ result: "not a signed payment email from Wise" }, { status: 422 });
    if (Date.now() - notice.date.getTime() > MAX_AGE_MS) return NextResponse.json({ result: "too old" });
    return NextResponse.json({ result: await handleNotice(admin, notice) });
  } catch (error) {
    // The script sends the email again after an error.
    console.error("Wise message:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Not saved yet." }, { status: 500 });
  }
}
