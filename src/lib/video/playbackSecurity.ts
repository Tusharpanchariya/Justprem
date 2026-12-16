import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { isDeviceLimitEnforced, parseDeviceMetadataFromHeaders } from "@/lib/student/deviceSession";

const CONCURRENT_WINDOW_SECONDS = 90;

export function getMaxStudentDevices(): number | null {
  if (!isDeviceLimitEnforced()) return null;
  const raw = Number(process.env.STUDENT_MAX_ACTIVE_DEVICES || 2);
  if (!Number.isFinite(raw) || raw < 1 || raw > 10) return 2;
  return Math.floor(raw);
}

export function getConcurrentStreamPolicy(): "block" | "warn" {
  if (!isDeviceLimitEnforced()) return "warn";
  const raw = (process.env.CONCURRENT_STREAM_POLICY || "block").trim().toLowerCase();
  return raw === "warn" ? "warn" : "block";
}

function isMissingProtectionSchema(err: { code?: string; message?: string } | null | undefined) {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("does not exist"))
  );
}

export async function authorizeAndTrackPlayback(params: {
  userId: string;
  courseId: string;
  lessonId: string;
  deviceSessionId: string | null;
  request?: Request | null;
  forceTakeover?: boolean;
  isHeartbeat?: boolean;
}): Promise<
  | { allowed: true; warning?: string }
  | { allowed: false; reason: "CONCURRENT_PLAYBACK_DETECTED"; message: string }
> {
  // Localhost preview account has no persistent multi-device sharing risk
  if (params.userId === LOCAL_TEST_USER_ID || !params.deviceSessionId) {
    return { allowed: true };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { allowed: true };
  }

  const hdrs = params.request ? params.request.headers : new Headers();
  const meta = parseDeviceMetadataFromHeaders(hdrs);
  const nowIso = new Date().toISOString();
  const concurrentCutoffIso = new Date(Date.now() - CONCURRENT_WINDOW_SECONDS * 1000).toISOString();

  if (params.forceTakeover) {
    await admin
      .from("playback_sessions")
      .update({ is_active: false })
      .eq("user_id", params.userId)
      .neq("device_session_id", params.deviceSessionId);

    await admin
      .from("video_security_events")
      .insert({
        user_id: params.userId,
        event_type: "playback_takeover",
        severity: "info",
        course_id: params.courseId,
        lesson_id: params.lessonId,
        device_session_id: params.deviceSessionId,
        ip_prefix: meta.ipPrefix,
        details: { deviceName: meta.deviceName },
      })
      .then(() => {});
  } else if (isDeviceLimitEnforced()) {
    // Check whether another active device session sent a playback heartbeat within the last 90 seconds
    const { data: otherStreams, error: checkErr } = await admin
      .from("playback_sessions")
      .select("id, device_session_id, lesson_id, ip_prefix, last_heartbeat_at")
      .eq("user_id", params.userId)
      .eq("is_active", true)
      .neq("device_session_id", params.deviceSessionId)
      .gte("last_heartbeat_at", concurrentCutoffIso)
      .limit(1);

    if (checkErr && isMissingProtectionSchema(checkErr)) {
      return { allowed: true };
    }

    if (otherStreams && otherStreams.length > 0) {
      await admin
        .from("video_security_events")
        .insert({
          user_id: params.userId,
          event_type: "simultaneous_playback",
          severity: "high",
          course_id: params.courseId,
          lesson_id: params.lessonId,
          device_session_id: params.deviceSessionId,
          ip_prefix: meta.ipPrefix,
          details: {
            otherDeviceSessionId: otherStreams[0].device_session_id,
            otherLessonId: otherStreams[0].lesson_id,
            deviceName: meta.deviceName,
          },
        })
        .then(() => {});

      const policy = getConcurrentStreamPolicy();
      if (policy === "block") {
        return {
          allowed: false,
          reason: "CONCURRENT_PLAYBACK_DETECTED",
          message:
            "This course account is currently playing video on another active device. Stop the other stream to play here.",
        };
      }
    }
  }

  // Upsert heartbeat for the current device session
  const { error: upsertErr } = await admin.from("playback_sessions").upsert(
    {
      user_id: params.userId,
      device_session_id: params.deviceSessionId,
      course_id: params.courseId,
      lesson_id: params.lessonId,
      ip_prefix: meta.ipPrefix,
      user_agent_hash: meta.userAgentHash,
      is_active: true,
      last_heartbeat_at: nowIso,
    },
    { onConflict: "user_id,device_session_id" },
  );

  if (upsertErr && isMissingProtectionSchema(upsertErr)) {
    return { allowed: true };
  }

  // On fresh token authorization (not periodic 30s heartbeats), audit for unusual access bursts
  if (!params.isHeartbeat) {
    await admin
      .from("video_security_events")
      .insert({
        user_id: params.userId,
        event_type: "token_issued",
        severity: "info",
        course_id: params.courseId,
        lesson_id: params.lessonId,
        device_session_id: params.deviceSessionId,
        ip_prefix: meta.ipPrefix,
        details: { deviceName: meta.deviceName, browser: meta.browser, os: meta.operatingSystem },
      })
      .then(() => {});

    const tenMinsAgoIso = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: recentEvents } = await admin
      .from("video_security_events")
      .select("ip_prefix")
      .eq("user_id", params.userId)
      .eq("event_type", "token_issued")
      .gte("created_at", tenMinsAgoIso)
      .limit(30);

    if (recentEvents) {
      const distinctNetworks = new Set(recentEvents.map((e) => e.ip_prefix).filter(Boolean));
      if (recentEvents.length >= 20 || distinctNetworks.size >= 3) {
        await admin
          .from("video_security_events")
          .insert({
            user_id: params.userId,
            event_type: "unusual_access_pattern",
            severity: "warning",
            course_id: params.courseId,
            lesson_id: params.lessonId,
            device_session_id: params.deviceSessionId,
            ip_prefix: meta.ipPrefix,
            details: {
              tokenCount10m: recentEvents.length,
              distinctIpPrefixes10m: distinctNetworks.size,
            },
          })
          .then(() => {});
      }
    }
  }

  return { allowed: true };
}
