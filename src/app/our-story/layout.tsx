import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Our Story | JustPrem",
  description: "Who we are, and how JustPrem brings harmoniums, kirtan and devotion together.",
};

export default function OurStoryLayout({ children }: { children: ReactNode }) {
  return children;
}
