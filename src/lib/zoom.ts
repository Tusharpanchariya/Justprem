/**
 * Zoom meetings by a Server-to-Server OAuth app of the teacher's own account.
 * Without its three settings the lessons use the teacher's own Zoom room, or the link is added by hand.
 */
const settings = () => ({ account: process.env.ZOOM_ACCOUNT_ID?.trim(), id: process.env.ZOOM_CLIENT_ID?.trim(), secret: process.env.ZOOM_CLIENT_SECRET?.trim() });
export const zoomConnected = () => Object.values(settings()).every(Boolean);

async function zoom(path: string, method: string, body?: unknown) {
  const { account, id, secret } = settings();
  const signal = AbortSignal.timeout(10_000);
  const access = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(account!)}`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
    signal,
  });
  const { access_token: token } = (await access.json().catch(() => ({}))) as { access_token?: string };
  if (!token) throw new Error(`Zoom did not accept the connection (${access.status}).`);
  const response = await fetch(`https://api.zoom.us/v2${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });
  if (!response.ok) throw new Error(`Zoom answered ${response.status}.`);
  return response.status === 204 ? null : ((await response.json()) as { id: number; join_url: string });
}

const when = (startsAt: string, minutes: number) => ({ start_time: new Date(startsAt).toISOString().replace(/\.\d+Z$/, "Z"), duration: minutes, timezone: "UTC" });

/** The student waits until the teacher lets them in. */
export async function createZoomMeeting(topic: string, startsAt: string, minutes: number) {
  const meeting = await zoom("/users/me/meetings", "POST", { topic, type: 2, ...when(startsAt, minutes), settings: { waiting_room: true, join_before_host: false } });
  return { url: meeting!.join_url, id: String(meeting!.id) };
}
export const moveZoomMeeting = (id: string, startsAt: string, minutes: number) => zoom(`/meetings/${encodeURIComponent(id)}`, "PATCH", when(startsAt, minutes));
export const deleteZoomMeeting = (id: string) => zoom(`/meetings/${encodeURIComponent(id)}`, "DELETE");
