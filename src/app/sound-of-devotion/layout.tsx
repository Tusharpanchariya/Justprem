import type { Metadata } from "next";
import type { ReactNode } from "react";

// Built again at most every five minutes, so the prices in the page source change when the offer ends.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "Sound of Devotion: Harmonium and Kirtan Courses | JustPrem",
  description: "Learn the harmonium online from the very beginning, and sing kirtan with your own voice.",
};

export default function SoundOfDevotionLayout({ children }: { children: ReactNode }) {
  return children;
}
