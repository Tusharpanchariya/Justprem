/**
 * The panel asks the admin addresses with an access token. A pretend Supabase answers here: only an administrator gets in.
 * Run: npx tsx scripts/check-panel-access.ts
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";

const people: Record<string, { id: string; role: string | null }> = { "a.boss.x": { id: "1", role: "admin" }, "a.student.x": { id: "2", role: null }, "a.teacher.x": { id: "3", role: "teacher" } };
const server = createServer((request, response) => {
  const url = new URL(request.url!, "http://x");
  const send = (value: unknown, status = 200) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(value)); };
  if (url.pathname === "/auth/v1/user") {
    const person = people[String(request.headers.authorization).replace("Bearer ", "")];
    return person ? send({ id: person.id, aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "" }) : send({ code: 403, error_code: "bad_jwt", msg: "invalid" }, 403);
  }
  const role = Object.values(people).find((person) => `eq.${person.id}` === url.searchParams.get("user_id"))?.role;
  send(role ? [{ role }] : []);
});

async function main() {
  await new Promise<void>((done) => server.listen(0, done));
  const base = `http://localhost:${(server.address() as { port: number }).port}`;
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: base, SUPABASE_SECRET_KEY: "pretend", ADMIN_ACCESS_TOKEN: "the-team-key" });
  const { requireAdminApi } = await import("../src/lib/auth/adminGuard");
  const enter = async (key: string) => {
    const guard = await requireAdminApi(new Request("http://x/api/admin/ask", { headers: { Authorization: `Bearer ${key}` } }));
    return guard.ok ? `${guard.adminIdentity.authMethod} ${guard.adminIdentity.userId}` : guard.response.status;
  };
  assert.equal(await enter("a.boss.x"), "supabase_admin 1");
  assert.equal(await enter("a.student.x"), 403);
  assert.equal(await enter("a.teacher.x"), 403);
  assert.equal(await enter("a.forged.x"), 401);
  assert.equal(await enter("the-team-key"), "admin_token null");
  console.log("All good");
  server.close();
}
main().catch((error) => { console.error(error); process.exit(1); });
