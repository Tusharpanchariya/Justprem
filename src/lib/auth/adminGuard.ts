import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";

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

/** The person behind an access token, confirmed by Supabase, and their roles. */
async function userOfToken(token: string) {
  const nobody = { user: null, roles: [] as string[] };
  const admin = createSupabaseAdminClient();
  if (!admin) return nobody;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return nobody;
  const { data: rows } = await admin.from("user_roles").select("role").eq("user_id", data.user.id);
  return { user: data.user, roles: (rows ?? []).map((row) => row.role as string) };
}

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

  // 2. Check authenticated Supabase session + server-verified 'admin' role in user_roles.
  // The website sends the session as a cookie, Abhishek's panel sends it in the Authorization header.
  const { user, roles } = bearerToken.split(".").length === 3 ? await userOfToken(bearerToken) : await getAuthenticatedStudent();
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
