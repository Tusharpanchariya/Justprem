import { createHash } from "crypto";

/**
 * Accounts that the owner closed for good. They stay closed here even when the database says that they are open:
 * no course, no student area and no admin tools on this website.
 * Each is kept twice: by its number, and by the fingerprint of its email, so a new account with the same email is closed too.
 * The storage function lesson-video has the same list for the videos.
 */
const CLOSED = new Set([
  "dcafeae1-2e03-4bbb-b164-2b67a73cc892",
  "475e741c-06a2-4f2b-9dc0-3c2a16859c7e",
  "002d9b30-f808-4bff-9016-6283050bbb68",
  "5327ebf98943e4680d99e565dc53d17c639933244c8634a6256d31f6cda1b113",
  "f40a849ab15e074b5c049e54d4cd6e9a0069bd317c6c74a7be53ec6c39c6c863",
  "f37f8702e1b5831968761160a640fb9244cc9035946a70f0a313f8b0250b2867",
]);

/** Gmail ignores dots and everything after a plus, so those spellings count as the same email. */
function fingerprint(email: string) {
  let [name, host = ""] = email.trim().toLowerCase().split("@");
  name = name.split("+")[0];
  if (host === "gmail.com" || host === "googlemail.com") [name, host] = [name.replaceAll(".", ""), "gmail.com"];
  return createHash("sha256").update(`just prem closed account\n${name}@${host}`).digest("hex");
}

export const isClosedAccount = (user: { id: string; email?: string }) =>
  CLOSED.has(user.id) || CLOSED.has(fingerprint(user.email ?? ""));
