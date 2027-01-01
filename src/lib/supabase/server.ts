import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { isClosedAccount } from "@/lib/auth/closedAccounts";

export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase URL or publishable key is not configured.");
  }
  return { url, key };
}

export async function createSupabaseServerClient() {
  const { url, key } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              sameSite: options?.sameSite ?? "lax",
              secure: process.env.NODE_ENV === "production" ? (options?.secure ?? true) : options?.secure,
            });
          });
        } catch {
          // Server Components cannot mutate cookies directly; proxy handles token refresh.
        }
      },
    },
  });
}

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secretKey) {
    return null;
  }
  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** The signed-in user and their roles. `loadRelated` runs alongside; its result is dropped if the user is not confirmed. */
export async function getAuthenticatedStudent<T = null>(
  loadRelated?: (userId: string, supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>) => Promise<T>,
) {
  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase.auth.getClaims();
  const userId = session?.claims.sub;
  if (!userId) return { supabase, user: null, roles: [] as string[], related: null };

  // Confirm the user with Supabase while the reads run, instead of before them.
  const [
    {
      data: { user },
      error,
    },
    { data: roleRows },
    related,
  ] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("user_roles").select("role").eq("user_id", userId),
    loadRelated ? loadRelated(userId, supabase) : null,
  ]);

  if (error || !user || user.id !== userId || isClosedAccount(user)) {
    return { supabase, user: null, roles: [] as string[], related: null };
  }

  const roles = (roleRows ?? []).map((row) => row.role as string);

  return { supabase, user, roles, related };
}

