import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEVICE_COOKIE_NAME, DEVICE_COOKIE_OPTIONS } from "@/lib/student/deviceCookie";
import { isLocalhostHostname, LOCAL_TEST_COOKIE_NAME } from "@/lib/student/localTestMode";

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, {
            ...options,
            sameSite: options?.sameSite ?? "lax",
            secure: process.env.NODE_ENV === "production" ? (options?.secure ?? true) : options?.secure,
          });
        });
      },
    },
  });

  // Validate and refresh the SSR session on auth, student and API routes only; the public pages stay static.
  // Harmonium guest shopping cart and checkout remain untouched.
  // The signature is checked here without a network call; pages and APIs still confirm the user with Supabase.
  const { data: session } = await supabase.auth.getClaims();

  const hostHeader = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const allowLocalBypass =
    process.env.NODE_ENV === "development" &&
    process.env.LOCAL_DEV_COURSE_BYPASS === "true" &&
    isLocalhostHostname(hostHeader) &&
    request.cookies.get(LOCAL_TEST_COOKIE_NAME)?.value !== "strict";

  if (request.nextUrl.pathname.startsWith("/student") && !session?.claims && !allowLocalBypass) {
    const loginUrl = new URL("/auth/login", request.url);
    const nextPath = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    loginUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(loginUrl);
  }

  // Without this the cookie would end while the student is still signed in, and the same phone would count as a new device.
  const device = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
  if (device && session?.claims && request.nextUrl.pathname.startsWith("/student")) {
    response.cookies.set(DEVICE_COOKIE_NAME, device, DEVICE_COOKIE_OPTIONS);
  }

  return response;
}

export const config = {
  matcher: [
    "/student/:path*",
    "/auth/:path*",
    "/api/student/:path*",
    "/api/auth/:path*",
    "/api/courses/:path*",
  ],
};

