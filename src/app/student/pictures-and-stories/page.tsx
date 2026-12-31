"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { PicturesAndStories } from "@/components/student/PicturesAndStories";
import { PortalBanner, PortalLinkButton, PortalLoadingSkeleton, PortalPageHeading, PortalSurface } from "@/components/student/PortalUI";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import type { StoryLibrary } from "@/data/picturesAndStories/stories";

type PageData = {
  mode: "local_preview" | "authenticated";
  enrolled: boolean;
  profile: { fullName: string; avatarUrl: string | null };
};

export default function StudentPicturesAndStoriesPage() {
  const router = useRouter();
  const [data, setData] = useState<PageData | null>(null);
  const [library, setLibrary] = useState<StoryLibrary | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/dashboard", { signal: controller.signal });
        if (response.status === 401) {
          const here = `${window.location.pathname}${window.location.search}`;
          return router.push(`/auth/login?next=${encodeURIComponent(here)}`);
        }
        if (!response.ok) throw new Error();
        const page = (await response.json()) as PageData;
        if (page.enrolled) {
          const stories = await studentApiFetch("/api/student/stories", { signal: controller.signal });
          if (!stories.ok) throw new Error();
          setLibrary((await stories.json()) as StoryLibrary);
        }
        setData(page);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    })();
    return () => controller.abort();
  }, [router]);

  return (
    <StudentShell
      studentName={data?.profile?.fullName || "Student"}
      avatarUrl={data?.profile?.avatarUrl}
      mode={data?.mode || "authenticated"}
      pageContext="Pictures and stories"
    >
      {error ? (
        <PortalBanner tone="danger">The library could not be loaded. Please reload the page.</PortalBanner>
      ) : !data ? (
        <PortalLoadingSkeleton rows={4} />
      ) : data.enrolled && library ? (
        <Suspense fallback={<PortalLoadingSkeleton rows={4} />}>
          <PicturesAndStories library={library} />
        </Suspense>
      ) : (
        <div className="space-y-7">
          <PortalPageHeading title="Pictures and stories" />
          <PortalSurface className="flex flex-wrap items-center justify-between gap-4 p-8">
            <div className="flex items-start gap-3">
              <Lock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
              <div>
                <h2 className="font-serif text-xl text-[var(--jp-ink)]">The library opens with the course</h2>
                <p className="mt-1 text-sm text-[var(--jp-muted)]">Stories for your kirtans, and old paintings to look at and download.</p>
              </div>
            </div>
            <PortalLinkButton href="/sound-of-devotion/recorded-foundation">View the course</PortalLinkButton>
          </PortalSurface>
        </div>
      )}
    </StudentShell>
  );
}
