import { z } from "zod";

export const SUPPORTED_LANGUAGES = ["en", "hi", "es", "de", "fr"] as const;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Enter a valid email address.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.");

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Full name must be at least 2 characters.")
  .max(120, "Full name must be 120 characters or fewer.");

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{6,8}$/, "Enter the 6 to 8-digit numeric verification code.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

export const signupOtpSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
  fullName: fullNameSchema.optional(),
});

export const setPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
    fullName: fullNameSchema.optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(72),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const updateProfileSchema = z.object({
  fullName: fullNameSchema.optional(),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long.")
    .regex(/^[+()\d\s.-]{0,30}$/, "Enter a valid phone number.")
    .nullable()
    .optional(),
  country: z.string().trim().max(100, "Country name is too long.").nullable().optional(),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
  profileCompleted: z.boolean().optional(),
});

/**
 * Only allow relative internal redirect targets so authentication flows never cause open redirects.
 */
export function sanitizeNextPath(raw: unknown, fallback = "/sound-of-devotion/recorded-foundation"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  return trimmed;
}

export function getAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const requestOrigin = new URL(request.url).origin;
  if (process.env.NODE_ENV === "production" && configured) {
    return configured;
  }
  return requestOrigin || configured || "http://localhost:3000";
}

