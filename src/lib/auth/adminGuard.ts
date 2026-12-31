import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";

function safeTokenEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export type AdminIdentity = {
  userId: string | null;
  authMethod: "supabase_admin" | "admin_token";
};

export async function requireAdminApi(request: Request): Promise<
  | { ok: true; adminIdentity: AdminIdentity }
  | { ok: false; response: NextResponse }
> {
  // 1. Check server-configured Admin Bearer Token (consistent with /api/admin/policy-acceptances)
  const configuredToken =
    process.env.ADMIN_ACCESS_TOKEN?.trim() || process.env.CHECKOUT_ADMIN_TOKEN?.trim();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (configuredToken && bearerToken && safeTokenEquals(bearerToken, configuredToken)) {
    return {
      ok: true,
      adminIdentity: { userId: null, authMethod: "admin_token" },
    };
  }

  // 2. Check authenticated Supabase session + server-verified 'admin' role in user_roles
  const { user, roles } = await getAuthenticatedStudent();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Administrator authentication required." },
        { status: 401 },
      ),
    };
  }

  if (!roles.includes("admin")) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Administrator privileges required." },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    adminIdentity: { userId: user.id, authMethod: "supabase_admin" },
  };
}
