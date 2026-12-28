// Sets a temporary password for students who already have an account.
//
//   node scripts/set-student-passwords.mjs first@example.com second@example.com
//
// Asks for the Supabase secret key (not shown while you paste it) and one password per student.
// Nothing is saved on this computer. Other accounts, courses and progress stay as they are.
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { createClient } from "@supabase/supabase-js";

const PROJECT_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wpaqbwnvblvweclqsnld.supabase.co";
const MIN_LENGTH = 8;
const MAX_LENGTH = 72;

const emails = [...new Set(process.argv.slice(2).map((email) => email.trim().toLowerCase()))];
if (!emails.length || emails.some((email) => !email.includes("@"))) {
  console.error("Give the email addresses of the students, with a space between them.");
  process.exit(1);
}

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});
const reader = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY), historySize: 0, prompt: "" });
const lines = reader[Symbol.asyncIterator]();

async function ask(question, { secret = false } = {}) {
  process.stdout.write(question);
  hidden = secret;
  const { value } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write("\n");
  return (value ?? "").trim();
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

const newClient = (key) => createClient(PROJECT_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });

console.log(`Supabase project: ${new URL(PROJECT_URL).hostname}`);
const key = await ask("Paste the Supabase secret key and press Enter (you will not see it): ", { secret: true });
if (!key) stop("No key given. Nothing was changed.");

const admin = newClient(key).auth.admin;
const { data, error } = await admin.listUsers({ perPage: 1000 });
if (error) stop(`Supabase did not accept this key: ${error.message}. Nothing was changed.`);

const students = emails.map((email) => ({ email, user: data.users.find((user) => user.email?.toLowerCase() === email) }));
const missing = students.filter((student) => !student.user).map((student) => student.email);
if (missing.length) stop(`No account for ${missing.join(", ")}. Nothing was changed.`);

for (const student of students) {
  student.password = await ask(`Password for ${student.email}: `);
  if (student.password.length < MIN_LENGTH || student.password.length > MAX_LENGTH) {
    stop(`A password needs ${MIN_LENGTH} to ${MAX_LENGTH} characters. Nothing was changed.`);
  }
}
reader.close();

let failed = 0;
for (const { email, user, password } of students) {
  const { error: saveError } = await admin.updateUserById(user.id, { password, user_metadata: { password_set: true } });
  // Signs in once like the student would, and out again.
  const student = newClient(key);
  const { error: signInError } = saveError ? { error: saveError } : await student.auth.signInWithPassword({ email, password });
  if (!signInError) await student.auth.signOut({ scope: "local" });
  if (signInError) failed += 1;
  console.log(signInError ? `NOT READY  ${email}: ${signInError.message}` : `READY      ${email}`);
}
process.exitCode = failed ? 1 : 0;
