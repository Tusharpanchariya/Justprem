/**
 * Redirects to a short-lived private link for one lesson file, for example "01.02".
 * The storage function checks the student's own sign-in and enrolment; only lesson 01.01 opens without a token.
 */
export async function redirectToLessonVideo(file: string, accessToken?: string) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/lesson-video?id=${encodeURIComponent(file)}`,
      {
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    const { src } = (await response.json()) as { src?: string };
    if (response.ok && src) return new Response(null, { status: 302, headers: { ...headers, Location: src } });
    return new Response("The video could not be opened", { status: response.ok ? 503 : response.status, headers });
  } catch {
    return new Response("The video could not be opened", { status: 503, headers });
  }
}
