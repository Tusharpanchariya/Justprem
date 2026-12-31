import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveClasses, type Tab } from "@/components/student/LiveClasses";
import { LIVE_LESSONS_ENABLED } from "@/lib/features";

export const metadata: Metadata = { title: "Lessons with your teacher | JustPrem" };

const TABS: Tab[] = ["book", "lessons", "homework", "messages"];

export default async function LiveClassesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  if (!LIVE_LESSONS_ENABLED) notFound();
  const { tab } = await searchParams;
  return <LiveClasses initialTab={TABS.find((id) => id === tab) ?? "book"} />;
}
