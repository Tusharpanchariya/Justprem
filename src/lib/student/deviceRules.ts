/** Which old sign-ins make room when a student signs in and every place is taken. Pure, so the server and the tests use the same rule. */

export type ActiveSignIn = { id: string; device_type: string; operating_system: string; last_active_at: string };
export type DeviceKind = Pick<ActiveSignIn, "device_type" | "operating_system">;

/** Phone, tablet or computer plus its system, not the browser: the browser inside an email app is still the same iPhone. */
const kindOf = ({ device_type, operating_system }: DeviceKind) =>
  device_type === "unknown" || operating_system.startsWith("Unknown") ? null : `${device_type}:${operating_system}`;

/**
 * The ids to sign out, longest unused first: sign-ins on the same kind of device as the new one, then sign-ins that
 * share their kind with a more recent one. The last sign-in on another kind of device always stays.
 * Empty when that does not make enough room, so nobody is signed out for nothing.
 */
export function signInsToReplace(active: ActiveSignIn[], signingIn: DeviceKind, limit: number): string[] {
  const needed = active.length - limit + 1;
  if (needed <= 0) return [];
  const oldestFirst = [...active].sort((a, b) => Date.parse(a.last_active_at) - Date.parse(b.last_active_at));
  const kind = kindOf(signingIn);
  const sameKind = oldestFirst.filter((item) => kind !== null && kindOf(item) === kind);
  const doubles = oldestFirst.filter(
    (item, index) => !sameKind.includes(item) && kindOf(item) !== null && oldestFirst.slice(index + 1).some((later) => kindOf(later) === kindOf(item)),
  );
  const replaceable = [...sameKind, ...doubles];
  return replaceable.length < needed ? [] : replaceable.slice(0, needed).map((item) => item.id);
}
