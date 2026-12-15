import { cookies, headers } from "next/headers";

export const LOCAL_TEST_USER_ID = "00000000-0000-4000-8000-000000000108";
export const LOCAL_TEST_COOKIE_NAME = "jps_local_mode";

export function isLocalhostHostname(rawHost: string | null | undefined): boolean {
  if (!rawHost) return false;
  const host = rawHost.split(",")[0].trim().toLowerCase();
  const hostname = host.replace(/:\d+$/, "");
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

/**
 * Localhost-only preview/bypass helper so you can inspect the entire student flow
 * on http://localhost:3000 without logging in or purchasing.
 *
 * Defense in depth:
 * 1) Never activates on non-localhost domains (e.g. justprem.shop or Vercel deploys).
 * 2) Requires development mode OR explicit LOCAL_DEV_COURSE_BYPASS=true in local env.
 * 3) Can be paused temporarily on localhost by setting cookie jps_local_mode=strict.
 */
export async function isLocalhostBypassActive(request?: Request | null): Promise<boolean> {
  const bypassFlagAllowed =
    process.env.NODE_ENV === "development" && process.env.LOCAL_DEV_COURSE_BYPASS === "true";

  if (!bypassFlagAllowed) {
    return false;
  }

  let hostHeader: string | null = null;
  let localCookieValue: string | undefined;

  if (request) {
    hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${LOCAL_TEST_COOKIE_NAME}=([^;]+)`));
    localCookieValue = match?.[1];
  } else {
    try {
      const hdrs = await headers();
      hostHeader = hdrs.get("x-forwarded-host") || hdrs.get("host");
      const cookieStore = await cookies();
      localCookieValue = cookieStore.get(LOCAL_TEST_COOKIE_NAME)?.value;
    } catch {
      return false;
    }
  }

  if (!isLocalhostHostname(hostHeader)) {
    return false;
  }

  if (localCookieValue === "strict") {
    return false;
  }

  return true;
}
