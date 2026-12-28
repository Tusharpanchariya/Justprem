import type { Metadata } from "next";
import type { ReactNode } from "react";
import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";

export const metadata: Metadata = {
  title: `${COURSES[LEVEL_1_ID].name}: Learn the Harmonium Online, Level 1 | JustPrem`,
  description: "Level 1 · Learn the harmonium from the very beginning, and sing your first kirtans.",
};

export default function RecordedFoundationLayout({ children }: { children: ReactNode }) {
  return children;
}
