import { revalidateTag, unstable_cache } from "next/cache";
import { paymentDefaults, UPI_ID } from "@/lib/academy/courseCheckout";
import { TEAM_EMAIL } from "@/lib/teamEmail";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

/** What the team can change in admin without new code. Every value has a default, so an empty table works. */
const courseSettingsSchema = z.object({
  /** The next lesson opens when the one before it is finished. */
  lessonsInOrder: z.boolean().default(true),
  lovesPerLesson: z.number().int().min(0).max(1000).default(10),
  lovesPerModule: z.number().int().min(0).max(1000).default(20),
  lovesForKirtan: z.number().int().min(0).max(1000).default(110),
  /** The practice week: enough days from Monday to Sunday give extra loves, once a week. */
  weekOn: z.boolean().default(false),
  weekDays: z.number().int().min(1).max(7).default(5),
  lovesPerWeek: z.number().int().min(0).max(1000).default(10),
  /** The gift opens after a teacher completes the course. */
  giftOn: z.boolean().default(true),
  lovesPerEuro: z.number().int().min(1).max(1000).default(10),
  giftMonths: z.number().int().min(1).max(60).default(12),
  /** The personal note on the certificate. */
  certificateNote: z
    .string()
    .trim()
    .max(400)
    .default(
      "Thank you for choosing this path. You came with your own voice, and you let it become an offering. Keep singing, also on the days when it feels small. Let every kirtan soften you from the inside, and carry that love to the people around you. This is how bhakti spreads, from one heart to the next. You will always have a place in our family.",
    ),
});

export const academySettingsSchema = z.object({
  upiINR: z
    .number()
    .int()
    .positive()
    .max(1000000)
    .default(paymentDefaults.upiINR),
  /** Where buyers in India pay by UPI themselves. Empty: UPI goes through Razorpay. */
  upiId: z.string().trim().regex(UPI_ID).or(z.literal("")).default(""),
  wiseUrl: z
    .url()
    .regex(/^https:\/\/wise\.com\/pay\/r\/[A-Za-z0-9_-]+$/)
    .default(paymentDefaults.wiseUrl),
  studentRecipients: z.array(z.email()).min(1).max(10).default([TEAM_EMAIL]),
  maxDevices: z.number().int().min(1).max(10).default(2),
  courses: z.record(z.string().max(100), courseSettingsSchema).default({}),
});

export type AcademySettings = z.infer<typeof academySettingsSchema>;
export type CourseSettings = z.infer<typeof courseSettingsSchema>;

const TAG = "academy-settings";
const KEY = "academy";

/** Always the saved values, for the admin page. */
export async function readAcademySettings(): Promise<AcademySettings> {
  const admin = createSupabaseAdminClient();
  const { data } = admin
    ? await admin
        .from("academy_settings")
        .select("value")
        .eq("key", KEY)
        .maybeSingle()
    : { data: null };
  const parsed = academySettingsSchema.safeParse(data?.value ?? {});
  return parsed.success ? parsed.data : academySettingsSchema.parse({});
}

/** The same values for the website, kept for a minute. */
export const getAcademySettings = unstable_cache(
  readAcademySettings,
  ["jp-academy-settings-v1"],
  { revalidate: 60, tags: [TAG] },
);

export async function getCourseSettings(
  courseId: string,
  settings?: AcademySettings,
): Promise<CourseSettings> {
  return courseSettingsSchema.parse(
    (settings ?? (await getAcademySettings())).courses[courseId] ?? {},
  );
}

export async function saveAcademySettings(value: AcademySettings) {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { error } = await admin
    .from("academy_settings")
    .upsert({ key: KEY, value, updated_at: new Date().toISOString() });
  if (error) {
    console.error("Academy settings were not saved:", error.message);
    return false;
  }
  revalidateTag(TAG, { expire: 0 });
  return true;
}
