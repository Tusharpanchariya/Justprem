import { createHash, randomBytes } from "crypto";
import type { NextResponse } from "next/server";
import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";
import { cancelIncludedLessons } from "@/lib/academy/liveLessons";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { courseHome } from "@/lib/academy/courseHome";
import { enrollmentDetails, notifyTeam } from "./studentNotice";
import { welcomeEmail } from "@/lib/academy/welcomeEmail";
import { ensureStudentProfileAndRole, lookupAuthUserStatusByEmail } from "@/lib/auth/accountGuards";
import { sendTransactionalEmails } from "@/lib/mailer";
import { siteUrl } from "@/lib/siteUrl";
import { attachDeviceCookie, registerOrValidateDeviceForUser } from "@/lib/student/deviceSession";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** How a student came to a course. */
export type AccessSource = "paid" | "harmonium" | "code" | "team";

const LINK_DAYS = 7;
/** A welcome email that stopped half-way may be tried again after this time. */
const CLAIM_MS = 5 * 60_000;

export const linkFingerprint = (token: string) => createHash("sha256").update(token).digest("hex");

/** The account for an email. A new one is made when there is none; `madeBy` names the order or code behind it. */
async function findOrCreateStudent(admin: SupabaseClient, email: string, name: string | null | undefined, madeBy: string) {
  const existing = await lookupAuthUserStatusByEmail(email);
  if (existing) return { userId: existing.userId, isNew: false };

  const fullName = name?.trim().slice(0, 120);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: fullName ? { full_name: fullName } : {},
    app_metadata: { made_by: madeBy },
  });
  if (data.user) {
    await ensureStudentProfileAndRole(admin, data.user, fullName);
    return { userId: data.user.id, isNew: true };
  }
  // Two messages about one payment can arrive together: the other one made the account.
  const made = await lookupAuthUserStatusByEmail(email);
  if (made) return { userId: made.userId, isNew: false };
  throw new Error(`The student account could not be made: ${error?.message ?? "unknown reason"}`);
}

/** A personal link that signs in with one tap. Only its fingerprint is saved. */
async function createAccessLink(admin: SupabaseClient, userId: string, courseId: string) {
  const token = randomBytes(32).toString("base64url");
  const { error } = await admin.from("course_access_links").insert({
    token_hash: linkFingerprint(token),
    user_id: userId,
    course_id: courseId,
    expires_at: new Date(Date.now() + LINK_DAYS * 86_400_000).toISOString(),
  });
  if (error) throw new Error(`The access link was not saved: ${error.message}`);
  return `${siteUrl()}/welcome/${token}`;
}

/** Sends the welcome email once. With `again` it goes out in any case, with a fresh link. */
export async function sendWelcome(admin: SupabaseClient, userId: string, courseId: string, again = false) {
  const now = new Date();
  const mine = () => admin.from("course_enrollments").update({ welcome_claimed_at: now.toISOString() }).eq("user_id", userId).eq("course_id", courseId).eq("status", "active");
  const claim = again ? mine() : mine().is("welcome_sent_at", null).or(`welcome_claimed_at.is.null,welcome_claimed_at.lt.${new Date(now.getTime() - CLAIM_MS).toISOString()}`);
  const { data: claimed, error } = await claim.select("id,order_id,source").maybeSingle();
  if (error || !claimed) return false;

  try {
    const { data: person } = await admin.from("profiles").select("email,full_name").eq("id", userId).maybeSingle();
    if (!person?.email) throw new Error("The student has no email address.");
    // Without a name, the profile holds the first part of the email.
    const name = person.full_name === person.email.split("@")[0] ? null : person.full_name;
    const link = await createAccessLink(admin, userId, courseId);
    const details=await enrollmentDetails(admin,claimed.order_id,claimed.source);
    const mail = await sendTransactionalEmails([welcomeEmail({ to: person.email, name, courseId, link,details })]);
    if(!again)await notifyTeam(admin,claimed.id,courseId,name||person.email,person.email,details).catch(error=>console.error("Team notification error",error));
    if (!mail.ok) throw new Error("The welcome email was not delivered.");
    await admin.from("course_enrollments").update({ welcome_sent_at: new Date().toISOString() }).eq("id", claimed.id);
    return true;
  } catch (reason) {
    console.error("Welcome email:", reason instanceof Error ? reason.message : reason);
    await admin.from("course_enrollments").update({ welcome_claimed_at: null }).eq("id", claimed.id);
    return false;
  }
}

type Grant = {
  email: string;
  name?: string | null;
  /** The signed-in student, when we know who it is. */
  userId?: string | null;
  courseId: string;
  source: AccessSource;
  reason?: string;
  grantedBy?: string;
  orderId?: string;
  paymentReference?: string | null;
};

/** Opens a course for an email. Safe to call again: a course that is open stays as it is, and one welcome email is sent. */
export async function grantCourse(admin: SupabaseClient, grant: Grant) {
  const email = grant.email.trim().toLowerCase();
  const { userId, isNew } = grant.userId
    ? { userId: grant.userId, isNew: false }
    : await findOrCreateStudent(admin, email, grant.name, grant.orderId ?? grant.source);

  const { data: current } = await admin
    .from("course_enrollments")
    .select("status,order_id,source")
    .eq("user_id", userId)
    .eq("course_id", grant.courseId)
    .maybeSingle();
  const how = { source: grant.source, reason: grant.reason ?? null, granted_by: grant.grantedBy ?? null, order_id: grant.orderId ?? null, ...(grant.paymentReference ? { payment_reference: grant.paymentReference } : {}) };

  if (current?.status === "active") {
    // Opened by an older version of the website, without a note how the student came.
    const unknown = grant.source === "paid" && !current.order_id && (!current.source || current.source === "paid");
    if (unknown) await admin.from("course_enrollments").update(how).eq("user_id", userId).eq("course_id", grant.courseId);
    const sameOrder = Boolean(grant.orderId) && (unknown || current.order_id === grant.orderId);
    return { userId, isNew, already: true, emailSent: sameOrder && (await sendWelcome(admin, userId, grant.courseId)) };
  }

  const values = { user_id: userId, course_id: grant.courseId, status: "active", enrolled_at: new Date().toISOString(), welcome_sent_at: null, welcome_claimed_at: null, ...how };
  // An overlapping webhook must never reset a welcome claim made by the browser.
  const { error } = current
    ? await admin.from("course_enrollments").update(values).eq("user_id",userId).eq("course_id",grant.courseId).neq("status","active")
    : await admin.from("course_enrollments").upsert(values,{onConflict:"user_id,course_id",ignoreDuplicates:true});
  if (error) throw new Error(`The course could not be opened: ${error.message}`);
  return { userId, isNew, already: false, emailSent: await sendWelcome(admin, userId, grant.courseId) };
}

/** Closes a course. The account and the progress stay, so it can be opened again. */
export async function closeCourse(admin: SupabaseClient, userId: string, courseId: string) {
  const [{ error }] = await Promise.all([
    admin.from("course_enrollments").update({ status: "revoked" }).eq("user_id", userId).eq("course_id", courseId),
    admin.from("course_access_links").delete().eq("user_id", userId).eq("course_id", courseId),
  ]);
  if (!error && courseId === LEVEL_2_ID && LIVE_LESSONS_ENABLED) await cancelIncludedLessons(admin, userId);
  return !error;
}

export type SignedIn = { next: string; cookie?: string };

/** Signs a student in on this device, without a password. The caller has checked that it is really them. */
export async function signInStudent(admin: SupabaseClient, userId: string, courseId: string, request: Request): Promise<SignedIn | null> {
  const { data: account } = await admin.auth.admin.getUserById(userId);
  const email = account.user?.email;
  if (!email) return null;
  const { data: link, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link.properties) return null;
  const supabase = await createSupabaseServerClient();
  const { data: session } = await supabase.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: link.properties.verification_type as EmailOtpType });
  if (!session.user) return null;

  const status = await lookupAuthUserStatusByEmail(email);
  const home = courseHome(courseId);
  const next = status?.hasPassword ? home : `${home}?welcome=1`;
  const signedIn = await signInDevice(userId, next, request);
  if (signedIn.next === next) await admin.from("course_enrollments").update({ signed_in_at: new Date().toISOString() }).eq("user_id", userId).is("signed_in_at", null);
  return signedIn;
}

/** Gives this device its place, also when the student is still signed in here but another device had replaced it. */
export async function signInDevice(userId: string, next: string, request: Request): Promise<SignedIn> {
  const device = await registerOrValidateDeviceForUser({ userId, request, createIfMissing: true, rotateIfRevoked: true, signingIn: true });
  if (!device.allowed) return { next: `/student/settings?tab=devices&limit=1&next=${encodeURIComponent(next)}` };
  return { next, cookie: device.newCookieValue };
}

/**
 * After paying, a new student goes straight to the first lesson.
 * Only for an account this very order made and nobody has opened yet: whoever types another
 * person's email never lands in that person's account, the link goes to the email instead.
 */
export async function signInNewStudent(admin: SupabaseClient, userId: string, courseId: string, madeBy: string, request: Request) {
  const { data } = await admin.auth.admin.getUserById(userId);
  if (!data.user || data.user.last_sign_in_at || data.user.app_metadata?.made_by !== madeBy) return null;
  return signInStudent(admin, userId, courseId, request);
}

export function withDevice<T extends NextResponse>(response: T, signedIn: SignedIn | null): T {
  if (signedIn?.cookie) attachDeviceCookie(response, signedIn.cookie);
  return response;
}
