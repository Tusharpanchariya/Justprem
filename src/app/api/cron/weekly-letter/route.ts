import { sendWeeklyLetter } from "@/lib/academy/weeklyLetter";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET) return new Response(null, { status: 401 });
  const db = createSupabaseAdminClient();
  if (!db) return new Response(null, { status: 503 });
  try {
    const result = await sendWeeklyLetter(db);
    return Response.json(result, { status: result.failed ? 502 : 200 });
  } catch (error) {
    console.error("Weekly letter:", error);
    return new Response(null, { status: 503 });
  }
}
