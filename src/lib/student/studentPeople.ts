import type { SupabaseClient } from "@supabase/supabase-js";

export type StudentPerson = { name: string; email: string };

/** Names and emails for a list of students, for the admin pages. */
export async function studentPeople(admin: SupabaseClient, userIds: (string | null | undefined)[]) {
  const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
  const people = new Map<string, StudentPerson>();
  // In parts, because the ids travel in the address of the request.
  for (let start = 0; start < ids.length; start += 100) {
    const { data } = await admin.from("profiles").select("id,full_name,email").in("id", ids.slice(start, start + 100));
    for (const row of data ?? []) people.set(row.id, { name: row.full_name || row.email || "Student", email: row.email || "" });
  }
  return people;
}
