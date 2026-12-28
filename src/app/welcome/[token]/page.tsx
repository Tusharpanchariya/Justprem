import type { Metadata } from "next";
import { OpenAccessLink } from "@/components/course/OpenAccessLink";

// The address is a personal key: it is never indexed and never passed on to other websites.
export const metadata: Metadata = { title: "Welcome | JustPrem", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function WelcomePage({ params }: { params: Promise<{ token: string }> }) {
  return <OpenAccessLink token={(await params).token} />;
}
