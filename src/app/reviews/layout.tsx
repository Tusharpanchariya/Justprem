import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reviews | JustPrem",
  description: "What people say about their JustPrem harmonium and the Sound of Devotion course.",
};

export default function ReviewsLayout({ children }: { children: ReactNode }) {
  return children;
}
