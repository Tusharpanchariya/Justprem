/**
 * The person behind a sign-in of the panel. The panel has its own database with its own people, and that database confirms
 * the sign-in and says who it is, so no key of ours is needed. Both values below are public; the panel shows them to every visitor.
 */
const PANEL = { url: process.env.PANEL_SUPABASE_URL?.trim() || "https://owybvzepuykdifziaxdd.supabase.co", key: process.env.PANEL_SUPABASE_KEY?.trim() || "sb_publishable_t3e2qcOaM27HvtynvKQLsg_XlUdckI_" };

export async function panelPerson(token: string): Promise<{ id: string; role: string } | null> {
  const ask = async (path: string) => {
    const response = await fetch(`${PANEL.url}${path}`, { headers: { apikey: PANEL.key, Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
    return response.ok ? response.json() : null;
  };
  const user = (await ask("/auth/v1/user")) as { id?: string } | null;
  if (!user?.id) return null;
  const [login] = ((await ask(`/rest/v1/logins?select=person_id&user_id=eq.${encodeURIComponent(user.id)}`)) ?? []) as { person_id: string }[];
  if (!login) return null;
  const [person] = ((await ask(`/rest/v1/items?select=data,gone&kind=eq.people&id=eq.${encodeURIComponent(login.person_id)}`)) ?? []) as { data: { role?: string; on?: boolean }; gone: boolean }[];
  return person && !person.gone && person.data.on === true && person.data.role ? { id: login.person_id, role: person.data.role } : null;
}
