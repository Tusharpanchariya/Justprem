import type { SupabaseClient } from "@supabase/supabase-js";

export type LoginDevice = { name: string; country: string; lastActive: string };
export type RecentLogin = { userId: string; name: string; email: string; lastActive: string; lastLogin: string | null; hasCourse: boolean; blocked: boolean; devices: LoginDevice[] };

const DEVICES_SHOWN = 3;
const time = (value: string | null | undefined) => (value ? Date.parse(value) : 0);

/** Everyone who ever signed in, the last one active first. Null when the list could not be read. */
export async function recentLogins(admin: SupabaseClient): Promise<RecentLogin[] | null> {
  const [users, devices, courses] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 1000 }),
    admin.from("user_device_sessions").select("user_id,device_name,country_hint,last_active_at").order("last_active_at", { ascending: false }).limit(1000),
    admin.from("course_enrollments").select("user_id").eq("status", "active").limit(5000),
  ]);
  if (users.error || devices.error || courses.error) {
    console.error("Recent logins:", users.error ?? devices.error ?? courses.error);
    return null;
  }

  const withCourse = new Set(courses.data.map((row) => row.user_id as string));
  const devicesOf = new Map<string, LoginDevice[]>();
  for (const row of devices.data) {
    const list = devicesOf.get(row.user_id) ?? [];
    const country = row.country_hint ?? "";
    // The same device signs in many times, only its latest time counts.
    if (!list.some((device) => device.name === row.device_name && device.country === country)) list.push({ name: row.device_name, country, lastActive: row.last_active_at });
    devicesOf.set(row.user_id, list);
  }

  return users.data.users
    .flatMap((user) => {
      const own = devicesOf.get(user.id) ?? [];
      const lastLogin = user.last_sign_in_at ?? null;
      const lastActive = time(own[0]?.lastActive) > time(lastLogin) ? own[0].lastActive : lastLogin;
      if (!lastActive) return [];
      return [{
        userId: user.id,
        name: String(user.user_metadata?.full_name ?? user.user_metadata?.name ?? ""),
        email: user.email ?? "",
        lastActive,
        lastLogin,
        hasCourse: withCourse.has(user.id),
        blocked: time(user.banned_until) > Date.now(),
        devices: own.slice(0, DEVICES_SHOWN),
      }];
    })
    .sort((a, b) => time(b.lastActive) - time(a.lastActive));
}
