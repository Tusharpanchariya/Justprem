/** Sends the player to a short-lived private link for lesson one. The other lessons are never requested here. */
export async function GET() {
  const unavailable = () => new Response("The video could not be opened", { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/lesson-video?id=01.01`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const { src } = (await response.json()) as { src?: string };
    if (!response.ok || !src) return unavailable();
    return new Response(null, { status: 302, headers: { Location: src, "Cache-Control": "no-store" } });
  } catch {
    return unavailable();
  }
}
