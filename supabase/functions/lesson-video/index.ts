// Gives a private link to one lesson video. The free lesson is for everyone, the others only for students who paid.
// The checks happen here, on the server, so changing the website in the browser opens nothing.
// A lesson in another language, such as 01.02.es, also needs that language to be bought.
// All videos lie in Abhishek's own Cloudflare: English in full/en, the other languages in es, fr, it, de, ru and zh.
// English has a reserve: the first storage. The secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY belong to it (a read-only key for that one bucket).
// This function signs the links to Abhishek's storage with a private key that only it can make;
// the storage knows the public half, which ?id=public-key shows and which opens nothing. If the service key of Supabase is ever
// replaced, put the new public half into the Worker (LINK_PUBLIC_KEY). Until then every lesson plays in English from the reserve.
// Deploy with --no-verify-jwt: visitors who are not signed in may ask for the free lesson.
declare const Deno: any;

const BUCKET = "justprem-videos";
const COURSE = "recorded-bhakti-foundation";
const FREE = "01.01";
const VIDEO_HOST = "justprem-videos.khata-home.workers.dev";
const LESSON = /^(0[1-5]\.[01]\d)(?:\.(es|fr|it|de|ru|zh))?$/;
/** Level 2, for example l2-01.02. Either way to buy it opens the lessons, from its day on. Before that only the team sees them. */
const LEVEL_2 = /^l2-0[1-9]\.(?!00)[0-4]\d$/;
const LEVEL_2_COURSES = ["2-months-bhakti-foundation", "level-2-recorded"];
/** The same day as LEVEL_2_OPENS_AT in src/lib/coursePricing.ts. Change them together. */
const LEVEL_2_OPENS_AT = Date.parse("2027-01-10T00:00:00+05:45");
/** The English videos exactly as they were made. The folder en holds smaller copies, which the website does not use. */
const ENGLISH = "full/en";
/** The same words as voiceId() on the website. */
const VOICE = "level-1-voice-";
const HOURS = 4;
const SITES = ["https://justprem.in", "https://www.justprem.in"];

/**
 * Accounts that Abhishek closed for good. They stay closed here even when the database says that they are open.
 * Each is kept twice: by its number, and by the fingerprint of its email, so a new account with the same email is closed too.
 * The website has the same list in src/lib/auth/closedAccounts.ts.
 */
const CLOSED = new Set([
  "dcafeae1-2e03-4bbb-b164-2b67a73cc892",
  "475e741c-06a2-4f2b-9dc0-3c2a16859c7e",
  "002d9b30-f808-4bff-9016-6283050bbb68",
  "5327ebf98943e4680d99e565dc53d17c639933244c8634a6256d31f6cda1b113",
  "f40a849ab15e074b5c049e54d4cd6e9a0069bd317c6c74a7be53ec6c39c6c863",
  "f37f8702e1b5831968761160a640fb9244cc9035946a70f0a313f8b0250b2867",
]);

const text = new TextEncoder();
const hex = (data: ArrayBuffer) =>
  [...new Uint8Array(data)].map((n) => n.toString(16).padStart(2, "0")).join("");
async function hmac(key: BufferSource, value: string) {
  const made = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", made, text.encode(value));
}

/** A signed download link (AWS Signature 4), which Cloudflare R2 accepts. */
export async function signedLink(at: {
  host: string;
  path: string;
  region: string;
  id: string;
  secret: string;
  seconds: number;
  date: Date;
}) {
  const time = at.date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = time.slice(0, 8);
  const scope = `${day}/${at.region}/s3/aws4_request`;
  const query = [
    "X-Amz-Algorithm=AWS4-HMAC-SHA256",
    `X-Amz-Credential=${encodeURIComponent(`${at.id}/${scope}`)}`,
    `X-Amz-Date=${time}`,
    `X-Amz-Expires=${at.seconds}`,
    "X-Amz-SignedHeaders=host",
  ].join("&");
  const request = ["GET", at.path, query, `host:${at.host}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const digest = hex(await crypto.subtle.digest("SHA-256", text.encode(request)));
  let key: BufferSource = text.encode(`AWS4${at.secret}`);
  for (const part of [day, at.region, "s3", "aws4_request"]) key = await hmac(key, part);
  const signature = hex(await hmac(key, ["AWS4-HMAC-SHA256", time, scope, digest].join("\n")));
  return `https://${at.host}${at.path}?${query}&X-Amz-Signature=${signature}`;
}

/** The key that signs the links to Abhishek's storage. It is made from the service key each time, and never leaves this function. */
async function linkKey() {
  const seed = new Uint8Array(await hmac(text.encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")), "just prem lesson video links 1"));
  const head = [0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20];
  return crypto.subtle.importKey("pkcs8", new Uint8Array([...head, ...seed]), "Ed25519", true, ["sign"]);
}

/** A link to a video in Abhishek's storage. Null when the file is not there or the storage does not answer: English then plays from the reserve, and the website plays English instead of another language. */
async function ownLink(lesson: string, folder: string) {
  const name = `${folder}/${lesson}.mp4`;
  const until = Math.floor(Date.now() / 1000) + HOURS * 3600;
  const link = `https://${VIDEO_HOST}/play/${name}?until=${until}&sig=${hex(await crypto.subtle.sign("Ed25519", await linkKey(), text.encode(`${name}\n${until}`)))}`;
  const there = await fetch(link, { method: "HEAD", signal: AbortSignal.timeout(4000) }).catch(() => null);
  return there?.ok ? link : null;
}

/** Gmail ignores dots and everything after a plus, so those spellings count as the same email. */
async function isClosed(id: string, email = "") {
  let [name, host = ""] = email.trim().toLowerCase().split("@");
  name = name.split("+")[0];
  if (host === "gmail.com" || host === "googlemail.com") [name, host] = [name.replaceAll(".", ""), "gmail.com"];
  const print = await crypto.subtle.digest("SHA-256", text.encode(`just prem closed account\n${name}@${host}`));
  return CLOSED.has(id) || CLOSED.has(hex(print));
}

/** Level 2: one of its two courses is enough. Null: nobody is signed in. */
async function mayOpenLevel2(token: string) {
  const base = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const who = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: service, Authorization: `Bearer ${token}` },
  });
  if (!who.ok) return null;
  const { id, email } = await who.json();
  if (!id) return null;
  if (await isClosed(id, email)) return false;
  const found = async (query: string) => {
    const rows = await fetch(`${base}/rest/v1/${query}`, { headers: { apikey: service, Authorization: `Bearer ${service}` } });
    if (!rows.ok) throw new Error("The access to Level 2 could not be read");
    return ((await rows.json()) as unknown[]).length > 0;
  };
  if (await found(`user_roles?select=role&user_id=eq.${id}&role=eq.admin`)) return true;
  if (Date.now() < LEVEL_2_OPENS_AT) return false;
  return found(`course_enrollments?select=course_id&user_id=eq.${id}&course_id=in.(${LEVEL_2_COURSES.join(",")})&status=eq.active`);
}

/** Everything in `needed` must be open for this student. Null: nobody is signed in. */
async function hasPaid(token: string, needed: string[]) {
  const base = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const who = await fetch(`${base}/auth/v1/user`, {
    headers: { apikey: service, Authorization: `Bearer ${token}` },
  });
  if (!who.ok) return null;
  const { id, email } = await who.json();
  if (!id) return null;
  if (await isClosed(id, email)) return false;
  const rows = await fetch(
    `${base}/rest/v1/course_enrollments?select=course_id&user_id=eq.${id}&course_id=in.(${needed.join(",")})&status=eq.active`,
    { headers: { apikey: service, Authorization: `Bearer ${service}` } },
  );
  if (!rows.ok) throw new Error("The enrolment could not be read");
  const open = ((await rows.json()) as { course_id: string }[]).map((row) => row.course_id);
  return needed.every((course) => open.includes(course));
}

export async function answer(request: Request) {
  const origin = request.headers.get("Origin") ?? "";
  const headers = {
    "Access-Control-Allow-Origin": SITES.includes(origin) ? origin : SITES[0],
    "Access-Control-Allow-Headers": "authorization, apikey",
    "Cache-Control": "no-store",
    Vary: "Origin",
  };
  const say = (status: number, body: object) => Response.json(body, { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (request.method === "GET" && id === "public-key") return say(200, { key: (await crypto.subtle.exportKey("jwk", await linkKey())).x });
  if (request.method === "GET" && LEVEL_2.test(id)) {
    try {
      const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
      const open = token ? await mayOpenLevel2(token) : null;
      if (open === null) return say(401, { error: "Please sign in" });
      if (!open) return say(403, { error: "This lesson is not open" });
      const src = await ownLink(id, ENGLISH);
      return src ? say(200, { src }) : say(404, { error: "This lesson is not there yet" });
    } catch (error) {
      console.error(error);
      return say(500, { error: "The video could not be opened" });
    }
  }
  const asked = LESSON.exec(id);
  if (request.method !== "GET" || !asked) return say(400, { error: "No such lesson" });
  const [, lesson, language] = asked;
  try {
    // The first lesson is free in every language.
    if (lesson !== FREE) {
      const token = request.headers.get("Authorization")?.replace(/^Bearer /, "");
      const paid = token ? await hasPaid(token, language ? [COURSE, VOICE + language] : [COURSE]) : null;
      if (paid === null) return say(401, { error: "Please sign in" });
      if (!paid) return say(403, { error: "This lesson opens with the course" });
    }
    if (language) {
      const src = await ownLink(lesson, language);
      return src ? say(200, { src }) : say(404, { error: "This lesson is not there in this language yet" });
    }
    const own = await ownLink(lesson, ENGLISH);
    if (own) return say(200, { src: own });
    console.error("English plays from the reserve:", lesson);
    // The keys may be saved under our names or under the names Cloudflare shows beside them.
    const account = Deno.env.get("R2_ACCOUNT_ID") ?? Deno.env.get("Account ID");
    const key = Deno.env.get("R2_ACCESS_KEY_ID") ?? Deno.env.get("Access Key ID");
    const secret = Deno.env.get("R2_SECRET_ACCESS_KEY") ?? Deno.env.get("Secret Access Key");
    // Without them there is no working link, and the website then keeps its stand-in video.
    if (!account || !key || !secret) {
      console.error("Keys found:", { account: !!account, key: !!key, secret: !!secret });
      return say(503, { error: "The videos are not connected yet" });
    }
    const src = await signedLink({
      host: `${account.trim()}.r2.cloudflarestorage.com`,
      path: `/${BUCKET}/${id}.mp4`,
      region: "auto",
      id: key.trim(),
      secret: secret.trim(),
      seconds: HOURS * 3600,
      date: new Date(),
    });
    return say(200, { src });
  } catch (error) {
    console.error(error);
    return say(500, { error: "The video could not be opened" });
  }
}

Deno.serve(answer);
