import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";
import { isLocalhostBypassActive } from "@/lib/student/localTestMode";
import { getMaxStudentDevices } from "@/lib/video/playbackSecurity";
import {
  attachDeviceCookie,
  getRequestDeviceIdentifier,
  isDeviceLimitEnforced,
  listStudentDeviceSessions,
  registerOrValidateDeviceForUser,
  revokeDeviceSessionForUser,
  revokeOtherDeviceSessionsForUser,
} from "@/lib/student/deviceSession";

const deviceActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("revoke_one"),
    deviceSessionId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("revoke_others"),
  }),
  z.object({
    action: z.literal("activate_current"),
  }),
]);

export async function GET(request: Request) {
  const { user } = await getAuthenticatedStudent();

  const maxDevices = getMaxStudentDevices();
  if (!user) {
    if (await isLocalhostBypassActive(request)) {
      return NextResponse.json({
        mode: "local_preview",
        maxDevices,
        currentDeviceAllowed: true,
        securityEvents: [],
        devices: [
          {
            id: "preview-device-1",
            deviceName: "Chrome on Windows (Preview)",
            deviceType: "desktop",
            browser: "Chrome",
            operatingSystem: "Windows",
            locationHint: "Localhost",
            lastActiveAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            revokedAt: null,
            status: "active",
            isCurrentDevice: true,
          },
        ],
      });
    }
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let identifier = await getRequestDeviceIdentifier(request);
  let devices = await listStudentDeviceSessions(user.id, identifier);
  let currentActive = devices.some((d) => d.isCurrentDevice && d.status === "active");
  let autoRegisteredCookie: string | undefined;

  if (!currentActive && !isDeviceLimitEnforced()) {
    const reg = await registerOrValidateDeviceForUser({
      userId: user.id,
      request,
      createIfMissing: true,
      rotateIfRevoked: true,
    });
    if (reg.allowed) {
      identifier = reg.identifier;
      autoRegisteredCookie = reg.newCookieValue;
      devices = await listStudentDeviceSessions(user.id, identifier);
      currentActive = devices.some((d) => d.isCurrentDevice && d.status === "active") || true;
    }
  }

  let securityEvents: Array<Record<string, unknown>> = [];
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data: evRows } = await admin
      .from("video_security_events")
      .select("id, event_type, severity, lesson_id, ip_prefix, details, created_at")
      .eq("user_id", user.id)
      .in("event_type", ["simultaneous_playback", "unusual_access_pattern", "playback_takeover"])
      .order("created_at", { ascending: false })
      .limit(10);
    if (evRows) securityEvents = evRows;
  }

  const response = NextResponse.json({
    mode: "authenticated",
    maxDevices,
    currentDeviceAllowed: currentActive,
    devices,
    securityEvents,
  });
  if (autoRegisteredCookie) {
    attachDeviceCookie(response, autoRegisteredCookie);
  }
  return response;
}

export async function POST(request: Request) {
  const { user, supabase } = await getAuthenticatedStudent();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json();
  const parsed = deviceActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid device action." }, { status: 400 });
  }

  const currentIdentifier = await getRequestDeviceIdentifier(request);
  const maxDevices = getMaxStudentDevices();

  if (parsed.data.action === "revoke_one") {
    const result = await revokeDeviceSessionForUser(user.id, parsed.data.deviceSessionId);
    if (!result.revoked) {
      return NextResponse.json({ error: "Device session not found." }, { status: 404 });
    }
    const devices = await listStudentDeviceSessions(user.id, currentIdentifier);
    return NextResponse.json({ success: true, maxDevices, devices });
  }

  if (parsed.data.action === "revoke_others") {
    const { revokedCount } = await revokeOtherDeviceSessionsForUser(user.id, currentIdentifier);
    await supabase.auth.signOut({ scope: "others" }).catch(() => {});
    const reg = await registerOrValidateDeviceForUser({
      userId: user.id,
      request,
      createIfMissing: true,
      rotateIfRevoked: true,
    });
    const devices = await listStudentDeviceSessions(user.id, reg.identifier);
    if (!reg.allowed) {
      return NextResponse.json(
        {
          error: "Could not activate this browser after signing out other devices. Please sign in again.",
          code: "DEVICE_LIMIT_REACHED",
          currentDeviceAllowed: false,
          maxDevices,
          devices,
        },
        { status: 403 },
      );
    }
    const response = NextResponse.json({
      success: true,
      revokedCount,
      currentDeviceAllowed: true,
      maxDevices,
      devices,
    });
    if (reg.newCookieValue) {
      attachDeviceCookie(response, reg.newCookieValue);
    }
    return response;
  }

  // action === "activate_current" (after revoking an old slot on 3rd-device screen)
  const reg = await registerOrValidateDeviceForUser({
    userId: user.id,
    request,
    createIfMissing: true,
    rotateIfRevoked: true,
  });

  if (!reg.allowed) {
    const devices = await listStudentDeviceSessions(user.id, reg.identifier);
    return NextResponse.json(
      {
        error:
          "Active device slots are still full. Sign out a device above or use 'Sign Out All Other Devices'.",
        code: "DEVICE_LIMIT_REACHED",
        maxDevices,
        devices,
      },
      { status: 403 },
    );
  }

  const devices = await listStudentDeviceSessions(user.id, reg.identifier);
  const response = NextResponse.json({
    success: true,
    currentDeviceAllowed: true,
    maxDevices,
    devices,
  });
  if (reg.newCookieValue) {
    attachDeviceCookie(response, reg.newCookieValue);
  }
  return response;
}
