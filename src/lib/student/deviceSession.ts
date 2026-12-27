import { createHmac, randomBytes, timingSafeEqual, createHash } from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const DEVICE_COOKIE_NAME = "jps_device";
const DEVICE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 60;

/**
 * Controls whether the per-student maximum active device limit and simultaneous
 * stream block are enforced. Kept opt-in via ENFORCE_STUDENT_DEVICE_LIMIT=true
 * while multi-device testing is in progress.
 */
export function isDeviceLimitEnforced(): boolean {
  return process.env.ENFORCE_STUDENT_DEVICE_LIMIT?.trim().toLowerCase() === "true";
}

export type DeviceSessionRecord = {
  id: string;
  user_id: string;
  session_identifier: string;
  device_name: string;
  device_type: "desktop" | "mobile" | "tablet" | "unknown";
  browser: string;
  operating_system: string;
  ip_prefix: string | null;
  country_hint: string | null;
  last_active_at: string;
  created_at: string;
  revoked_at: string | null;
  status: "active" | "revoked" | "expired";
};

function getDeviceSecret(): string {
  const secret =
    process.env.DEVICE_SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.CHECKOUT_ADMIN_TOKEN ||
    "justprem-dev-device-secret";
  return secret;
}

function signIdentifier(identifier: string): string {
  return createHmac("sha256", getDeviceSecret()).update(identifier).digest("base64url");
}

export function createSignedDeviceToken(existingIdentifier?: string): {
  identifier: string;
  cookieValue: string;
} {
  const identifier = existingIdentifier || randomBytes(24).toString("base64url");
  const sig = signIdentifier(identifier);
  return { identifier, cookieValue: `${identifier}.${sig}` };
}

export function verifySignedDeviceToken(rawValue: string | undefined | null): string | null {
  if (!rawValue || typeof rawValue !== "string") return null;
  const parts = rawValue.split(".");
  if (parts.length !== 2) return null;
  const [identifier, providedSig] = parts;
  if (!identifier || !providedSig || identifier.length < 16 || identifier.length > 128) return null;

  const expectedSig = signIdentifier(identifier);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }
  return identifier;
}

export function hashIdentifierForDb(identifier: string): string {
  return createHash("sha256").update(identifier).digest("hex");
}

export function attachDeviceCookie(response: NextResponse, cookieValue: string) {
  response.cookies.set(DEVICE_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearDeviceCookie(response: NextResponse) {
  response.cookies.set(DEVICE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

function extractIpPrefix(rawIp: string | null): string | null {
  if (!rawIp) return null;
  const first = rawIp.split(",")[0].trim();
  if (!first) return null;
  if (first.includes(".")) {
    const parts = first.split(".");
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.0/24` : null;
  }
  if (first.includes(":")) {
    return `${first.split(":").slice(0, 3).join(":")}::/48`;
  }
  return null;
}

export function parseDeviceMetadataFromHeaders(hdrs: Headers) {
  const ua = hdrs.get("user-agent") || "";
  const lower = ua.toLowerCase();

  let deviceType: "desktop" | "mobile" | "tablet" | "unknown" = "desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = "tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = "mobile";
  } else if (!ua) {
    deviceType = "unknown";
  }

  let browser = "Browser";
  if (lower.includes("edg/")) browser = "Microsoft Edge";
  else if (lower.includes("opr/") || lower.includes("opera")) browser = "Opera";
  else if (lower.includes("chrome/") && !lower.includes("edg/")) browser = "Chrome";
  else if (lower.includes("safari/") && !lower.includes("chrome/")) browser = "Safari";
  else if (lower.includes("firefox/")) browser = "Firefox";

  let os = "Unknown OS";
  if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("mac os") || lower.includes("macintosh")) os = deviceType === "mobile" ? "iOS" : "macOS";
  else if (lower.includes("iphone") || lower.includes("ipad")) os = "iOS";
  else if (lower.includes("android")) os = "Android";
  else if (lower.includes("linux")) os = "Linux";

  const deviceName = `${browser} on ${os}`;
  const ipPrefix = extractIpPrefix(hdrs.get("x-forwarded-for") || hdrs.get("x-real-ip"));
  const countryHint = hdrs.get("x-vercel-ip-country") || hdrs.get("cf-ipcountry") || null;
  const userAgentHash = createHash("sha256").update(ua).digest("hex").slice(0, 32);

  return { deviceName, deviceType, browser, operatingSystem: os, ipPrefix, countryHint, userAgentHash };
}

export async function getRequestDeviceIdentifier(request?: Request | null): Promise<string | null> {
  if (request) {
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${DEVICE_COOKIE_NAME}=([^;]+)`));
    return verifySignedDeviceToken(match?.[1] ? decodeURIComponent(match[1]) : null);
  }
  try {
    const cookieStore = await cookies();
    return verifySignedDeviceToken(cookieStore.get(DEVICE_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

type DeviceMetadata = ReturnType<typeof parseDeviceMetadataFromHeaders>;

async function runRegisterDeviceRpc(
  admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  userId: string,
  hashedSessionId: string,
  meta: DeviceMetadata,
  maxDevices: number,
) {
  let { data, error } = await admin.rpc("register_or_validate_device_session", {
    p_user_id: userId,
    p_session_identifier: hashedSessionId,
    p_device_name: meta.deviceName,
    p_device_type: meta.deviceType,
    p_browser: meta.browser,
    p_operating_system: meta.operatingSystem,
    p_ip_prefix: meta.ipPrefix,
    p_country_hint: meta.countryHint,
    p_user_agent_hash: meta.userAgentHash,
    p_idle_expiry_days: 30,
    p_max_devices: maxDevices,
  });

  // Backward compatibility if supabase_video_protection.sql (11th arg p_max_devices) has not been applied yet
  if (error && (error as { code?: string }).code === "PGRST202") {
    const legacyRes = await admin.rpc("register_or_validate_device_session", {
      p_user_id: userId,
      p_session_identifier: hashedSessionId,
      p_device_name: meta.deviceName,
      p_device_type: meta.deviceType,
      p_browser: meta.browser,
      p_operating_system: meta.operatingSystem,
      p_ip_prefix: meta.ipPrefix,
      p_country_hint: meta.countryHint,
      p_user_agent_hash: meta.userAgentHash,
      p_idle_expiry_days: 30,
    });
    data = legacyRes.data;
    error = legacyRes.error;
  }

  return { data, error };
}

export async function registerOrValidateDeviceForUser(params: {
  userId: string;
  request?: Request | null;
  createIfMissing?: boolean;
  rotateIfRevoked?: boolean;
}): Promise<{
  allowed: boolean;
  reason: "existing_active" | "registered" | "device_limit_reached" | "session_revoked" | "missing_cookie" | "schema_unavailable";
  activeCount: number;
  sessionId: string | null;
  identifier: string | null;
  newCookieValue?: string;
}> {
  const admin = createSupabaseAdminClient();
  let identifier = await getRequestDeviceIdentifier(params.request);
  let newCookieValue: string | undefined;

  if (!identifier) {
    if (params.createIfMissing === false) {
      return {
        allowed: false,
        reason: "missing_cookie",
        activeCount: 0,
        sessionId: null,
        identifier: null,
      };
    }
    const created = createSignedDeviceToken();
    identifier = created.identifier;
    newCookieValue = created.cookieValue;
  }

  if (!admin) {
    return {
      allowed: true,
      reason: "schema_unavailable",
      activeCount: 1,
      sessionId: null,
      identifier,
      newCookieValue,
    };
  }

  const hdrs = params.request ? params.request.headers : await headers();
  const meta = parseDeviceMetadataFromHeaders(hdrs);
  let hashedSessionId = hashIdentifierForDb(identifier);
  const rawMax = Number(process.env.STUDENT_MAX_ACTIVE_DEVICES || 2);
  const maxDevices = Number.isFinite(rawMax) && rawMax >= 1 && rawMax <= 10 ? Math.floor(rawMax) : 2;
  // 10 is the most the database function accepts. Without enforcement it saves two extra calls per request.
  const deviceLimit = isDeviceLimitEnforced() ? maxDevices : 10;

  let { data, error } = await runRegisterDeviceRpc(
    admin,
    params.userId,
    hashedSessionId,
    meta,
    deviceLimit,
  );

  if (!error) {
    const initialRow = Array.isArray(data) ? data[0] : data;
    if (!initialRow?.allowed && initialRow?.reason === "session_revoked" && params.rotateIfRevoked) {
      // Fresh sign-in / explicit device activation: mint a clean device token instead of keeping a stale revoked cookie.
      const rotated = createSignedDeviceToken();
      identifier = rotated.identifier;
      newCookieValue = rotated.cookieValue;
      hashedSessionId = hashIdentifierForDb(identifier);
      const rerun = await runRegisterDeviceRpc(
        admin,
        params.userId,
        hashedSessionId,
        meta,
        deviceLimit,
      );
      data = rerun.data;
      error = rerun.error;
    }
  }

  if (error) {
    const code = (error as { code?: string }).code;
    if (code === "42883" || code === "PGRST202" || code === "42P01" || code === "PGRST205") {
      return {
        allowed: true,
        reason: "schema_unavailable",
        activeCount: 1,
        sessionId: null,
        identifier,
        newCookieValue,
      };
    }
    console.error("Device session registration error:", error);
    return {
      allowed: false,
      reason: "session_revoked",
      activeCount: 0,
      sessionId: null,
      identifier,
    };
  }

  const row = Array.isArray(data) ? data[0] : data;
  const allowed = Boolean(row?.allowed);
  const reason = (row?.reason || "registered") as
    | "existing_active"
    | "registered"
    | "device_limit_reached"
    | "session_revoked";

  if (!allowed && reason === "device_limit_reached" && !isDeviceLimitEnforced()) {
    const { data: insertedRow, error: insertError } = await admin
      .from("user_device_sessions")
      .upsert(
        {
          user_id: params.userId,
          session_identifier: hashedSessionId,
          device_name: meta.deviceName || "Web Browser",
          device_type: meta.deviceType,
          browser: meta.browser || "Unknown",
          operating_system: meta.operatingSystem || "Unknown",
          ip_prefix: meta.ipPrefix,
          country_hint: meta.countryHint,
          user_agent_hash: meta.userAgentHash,
          status: "active",
          revoked_at: null,
          last_active_at: new Date().toISOString(),
        },
        { onConflict: "user_id,session_identifier" },
      )
      .select("id")
      .single();

    if (insertError) {
      console.error("Unlimited device session registration fallback error:", insertError);
      return {
        allowed: true,
        reason: "registered",
        activeCount: Number(row?.active_count ?? 1),
        sessionId: null,
        identifier,
        newCookieValue,
      };
    }

    const { count } = await admin
      .from("user_device_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", params.userId)
      .eq("status", "active");

    return {
      allowed: true,
      reason: "registered",
      activeCount: typeof count === "number" ? count : Number(row?.active_count ?? 1),
      sessionId: (insertedRow?.id as string | undefined) ?? null,
      identifier,
      newCookieValue,
    };
  }

  return {
    allowed,
    reason,
    activeCount: Number(row?.active_count ?? 0),
    sessionId: (row?.session_id as string | null) ?? null,
    identifier,
    newCookieValue: allowed ? newCookieValue : undefined,
  };
}

export async function listStudentDeviceSessions(userId: string, currentIdentifier: string | null) {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];

  const currentHash = currentIdentifier ? hashIdentifierForDb(currentIdentifier) : null;
  const { data, error } = await admin
    .from("user_device_sessions")
    .select(
      "id, user_id, session_identifier, device_name, device_type, browser, operating_system, ip_prefix, country_hint, last_active_at, created_at, revoked_at, status",
    )
    .eq("user_id", userId)
    .order("last_active_at", { ascending: false })
    .limit(20);

  if (error || !data) return [];

  return (data as DeviceSessionRecord[]).map((row) => ({
    id: row.id,
    deviceName: row.device_name,
    deviceType: row.device_type,
    browser: row.browser,
    operatingSystem: row.operating_system,
    locationHint: row.country_hint || (row.ip_prefix ? `Network ${row.ip_prefix}` : "Current region"),
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
    revokedAt: row.revoked_at,
    status: row.status,
    isCurrentDevice: Boolean(currentHash && row.session_identifier === currentHash),
  }));
}

export async function revokeDeviceSessionForUser(userId: string, deviceSessionId: string) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { revoked: false };

  const { data, error } = await admin
    .from("user_device_sessions")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("id", deviceSessionId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error || !data) return { revoked: false };
  return { revoked: true };
}

export async function revokeOtherDeviceSessionsForUser(userId: string, currentIdentifier: string | null) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { revokedCount: 0 };

  const currentHash = currentIdentifier ? hashIdentifierForDb(currentIdentifier) : null;
  let query = admin
    .from("user_device_sessions")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("status", "active");

  if (currentHash) {
    query = query.neq("session_identifier", currentHash);
  }

  const { data } = await query.select("id");
  return { revokedCount: data?.length ?? 0 };
}

export async function revokeCurrentDeviceSessionForUser(userId: string, currentIdentifier: string | null) {
  if (!currentIdentifier) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  const currentHash = hashIdentifierForDb(currentIdentifier);
  await admin
    .from("user_device_sessions")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("session_identifier", currentHash);
}
