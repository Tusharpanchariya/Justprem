import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Harmoniums for Kirtan | JustPrem",
  description: "Handcrafted harmoniums for kirtan, bhajan and daily practice, from JustPrem in Rishikesh.",
};

export default function HarmoniumsLayout({ children }: { children: ReactNode }) {
  return children;
}
