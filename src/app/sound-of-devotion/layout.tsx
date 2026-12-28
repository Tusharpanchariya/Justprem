import type { ReactNode } from "react";

// Built again at most every five minutes, so the prices in the page source change when the offer ends.
export const revalidate = 300;

export default function SoundOfDevotionLayout({ children }: { children: ReactNode }) {
  return children;
}
