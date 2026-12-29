export const DEVICE_COOKIE_NAME = "jps_device";

/** A year, and every visit starts it again, so a student who comes back stays signed in on the same device. */
export const DEVICE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
};
