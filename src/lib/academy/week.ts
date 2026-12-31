export const EXTRAS_BUCKET = "course-extras";

const DAY = 86400000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The student's own date. The browser only says its time zone, the clock is the server's. */
export const localDay = (offsetMinutes: number, now = Date.now()) => iso(now - offsetMinutes * 60000);

/** Monday to Sunday of the week this day is in. */
export function weekOf(day: string) {
  const time = Date.parse(day);
  const monday = time - ((new Date(time).getUTCDay() + 6) % 7) * DAY;
  return Array.from({ length: 7 }, (_, index) => iso(monday + index * DAY));
}

/** The first practice week starts on this Monday, in the student's own time. */
const FIRST_MONDAY = "2027-01-04";
export const weekHasStarted = (day: string) => day >= FIRST_MONDAY;

/** Capitals, accents, spaces and signs do not matter, and Jai Gurudeva is also Jay Guru Dev or Jaya Gurudev. */
export const plainWord = (word: string) =>
  word
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((part) => part.replace(/(?<=.)a+$/u, ""))
    .join("")
    .replace(/ee|y/g, "i")
    .replace(/oo/g, "u")
    .replace(/w/g, "v")
    .replace(/sh/g, "s")
    .replace(/(\p{L})\1+/gu, "$1");

/** A word works until its last day is over everywhere in the world. */
export const wordStillWorks = (lastDay: string, now = Date.now()) => now < Date.parse(lastDay) + DAY + DAY / 2;
