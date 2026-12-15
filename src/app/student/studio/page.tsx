"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PortalLoadingSkeleton } from "@/components/student/PortalUI";

function StudioRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const tab = searchParams.get("tab");
    const song = searchParams.get("song");

    if (tab === "kirtans") {
      const next = new URLSearchParams();
      if (song) next.set("song", song);
      const query = next.toString();
      router.replace(`/student/kirtan-guide${query ? `?${query}` : ""}`);
      return;
    }

    const next = new URLSearchParams();
    if (tab) next.set("tab", tab);
    const query = next.toString();
    router.replace(`/practice-studio${query ? `?${query}` : ""}`);
  }, [router, searchParams]);

  return (
    <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] p-6 sm:p-10">
      <div className="mx-auto max-w-6xl">
        <PortalLoadingSkeleton rows={3} />
      </div>
    </div>
  );
}

export default function StudentStudioRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] p-6 sm:p-10">
          <div className="mx-auto max-w-6xl">
            <PortalLoadingSkeleton rows={3} />
          </div>
        </div>
      }
    >
      <StudioRedirectInner />
    </Suspense>
  );
}
