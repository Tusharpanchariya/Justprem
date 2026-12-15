import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export type AuthUserStatus = {
  userId: string;
  emailConfirmed: boolean;
  hasPassword: boolean;
  providers: string[];
};

/**
 * Inspects whether an account already exists for an email using server-only admin RPC.
 * Never reveals private metadata directly to unauthenticated callers beyond safe guidance.
 */
export async function lookupAuthUserStatusByEmail(email: string): Promise<AuthUserStatus | null> {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;

  const { data, error } = await admin.rpc("get_auth_user_status_by_email", {
    p_email: email.trim().toLowerCase(),
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }

  const row = data[0] as {
    user_id: string;
    email_confirmed: boolean;
    has_password: boolean;
    providers: string[] | null;
  };

  return {
    userId: row.user_id,
    emailConfirmed: Boolean(row.email_confirmed),
    hasPassword: Boolean(row.has_password),
    providers: row.providers ?? [],
  };
}

/**
 * Ensures the authenticated user has exactly one profile row and a default 'student' role.
 * Works safely even if DB trigger was delayed or a user existed before migration.
 */
export async function ensureStudentProfileAndRole(
  userClient: SupabaseClient,
  user: User,
  preferredFullName?: string,
) {
  const admin = createSupabaseAdminClient();
  const db = admin ?? userClient;

  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const resolvedName =
    preferredFullName?.trim() ||
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    (user.email ? user.email.split("@")[0] : "Student");

  const resolvedAvatar =
    (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
    (typeof meta.picture === "string" && meta.picture.trim()) ||
    null;

  const { data: existingProfile } = await db
    .from("profiles")
    .select("id, full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  if (!existingProfile && admin) {
    await admin.from("profiles").upsert(
      {
        id: user.id,
        full_name: resolvedName.slice(0, 120),
        email: (user.email ?? "").toLowerCase(),
        avatar_url: resolvedAvatar,
      },
      { onConflict: "id" },
    );
  } else if (existingProfile && preferredFullName?.trim()) {
    await db
      .from("profiles")
      .update({ full_name: preferredFullName.trim().slice(0, 120) })
      .eq("id", user.id);
  }

  if (admin) {
    await admin
      .from("user_roles")
      .upsert({ user_id: user.id, role: "student" }, { onConflict: "user_id,role" });
  }
}

export function extractAuthProviderInfo(user: User) {
  const identities = user.identities ?? [];
  const providers = Array.from(
    new Set(
      identities
        .map((identity) => identity.provider)
        .filter((provider): provider is string => Boolean(provider)),
    ),
  );
  const hasGoogle = providers.includes("google");
  const hasEmailIdentity = providers.includes("email");
  const passwordSetFlag = Boolean((user.user_metadata as Record<string, unknown> | undefined)?.password_set);

  return {
    providers,
    hasGoogle,
    hasEmailPassword: passwordSetFlag || hasEmailIdentity,
    emailVerified: Boolean(user.email_confirmed_at),
  };
}

