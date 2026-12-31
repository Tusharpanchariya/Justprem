/** Set to true to bring the Practice Studio back: its menu links, home page block and address. */
export const PRACTICE_STUDIO_ENABLED: boolean = false;

/** One-to-one lessons that a student books on the site. Off until the booking, the payment and the emails are ready. */
export const LIVE_LESSONS_ENABLED: boolean = process.env.NEXT_PUBLIC_LIVE_LESSONS === "on";
