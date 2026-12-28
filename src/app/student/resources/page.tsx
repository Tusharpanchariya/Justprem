"use client";

import { BookOffer } from "@/components/course/BookOffer";
import { Level2Invitation, LEVEL_2_PREPARING_TEXT } from "@/components/student/Level2Invitation";
import { useLevel1Pdfs, type Level2Pdf } from "@/hooks/useLevel1Pdfs";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Lock } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { Level1Resources } from "@/components/student/Level1Resources";
import { PdfPreviewModal, type PdfPreviewTarget } from "@/components/student/PdfPreviewModal";
import {
  PortalBanner,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";

type ResourceItem = {
  id: string;
  module_id?: string;
  lesson_id?: string | null;
  title: string;
  file_name: string;
};

type DashboardModulesResponse = {
  mode: "local_preview" | "authenticated";
  enrolled: boolean;
  course: { id: string; title: string };
  profile?: { fullName?: string; avatarUrl?: string | null };
};

function Level2Resources({ files, onOpen }: { files: Level2Pdf[]; onOpen: (file: Level2Pdf) => void }) {
  if (!files.length) return <PortalBanner>{LEVEL_2_PREPARING_TEXT}</PortalBanner>;
  return (
    <section aria-labelledby="level-2-pdfs">
      <h2 id="level-2-pdfs" className="font-serif text-2xl text-[var(--jp-ink)]">Level 2 · Bhāva</h2>
      <PortalSurface className="mt-3 divide-y divide-[var(--jp-border)]">
        {files.map((file) => (
          <button key={file.id} type="button" onClick={() => onOpen(file)} className="flex min-h-12 w-full cursor-pointer items-center gap-3.5 px-5 py-3 text-left text-base text-[var(--jp-ink)] hover:bg-[var(--jp-surface-soft)]">
            <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" /> {file.title}
          </button>
        ))}
      </PortalSurface>
    </section>
  );
}

export default function StudentResourcesPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardModulesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const pdfs = useLevel1Pdfs();
  const [previewPdf, setPreviewPdf] = useState<{
    target: PdfPreviewTarget;
    scope: "module" | "lesson";
    courseId?: string;
    resourceId: string;
    moduleId?: string;
    lessonId?: string | null;
  } | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await studentApiFetch("/api/student/dashboard", { signal });
      if (res.status === 401) {
        router.push(`/auth/login?next=${encodeURIComponent(`/student/resources${window.location.search}`)}`);
        return;
      }
      if (res.ok) setData((await res.json()) as DashboardModulesResponse);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setNotice("Unable to load course resources. Please retry.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const accessPdf = async (
    item: ResourceItem,
    scope: "module" | "lesson",
    disposition: "download" | "preview",
    courseId = data?.course.id,
  ) => {
    if (!data) return;
    setNotice("");
    try {
      const res = await studentApiFetch("/api/student/resources/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          resourceId: item.id,
          courseId,
          moduleId: scope === "module" ? item.module_id : undefined,
          lessonId: scope === "lesson" ? item.lesson_id ?? undefined : undefined,
          disposition,
        }),
      });
      const payload = (await res.json()) as { url?: string; error?: string; fileName?: string };
      if (!res.ok || !payload.url) {
        setNotice(payload.error || "Could not prepare signed PDF link.");
        return;
      }
      if (disposition === "preview") {
        setPreviewPdf({
          scope,
          courseId,
          resourceId: item.id,
          moduleId: item.module_id,
          lessonId: item.lesson_id,
          target: {
            url: payload.url,
            title: item.title,
            fileName: payload.fileName || item.file_name,
          },
        });
      } else {
        window.open(payload.url, "_blank", "noopener,noreferrer");
      }
    } catch {
      setNotice("There is no connection. Please try again.");
    }
  };

  const openLevel2 = (file: Level2Pdf) =>
    void accessPdf({ id: file.id, title: file.title, module_id: file.moduleId, lesson_id: file.lessonId, file_name: `${file.title}.pdf` }, file.scope, "preview", LEVEL_2_ID);

  return (
    <StudentShell
      studentName={data?.profile?.fullName || "Student"}
      avatarUrl={data?.profile?.avatarUrl}
      mode={data?.mode || "authenticated"}
      pageContext="Course Resources"
    >
      <div className="space-y-8">
        <PortalPageHeading
          title="Resources"
          description="All the books and PDFs of your course, in one place."
        />

        {notice && <PortalBanner tone="warning">{notice}</PortalBanner>}

        <Level1Resources />

        {loading ? (
          <PortalLoadingSkeleton rows={4} />
        ) : data && !data.enrolled ? (
          <PortalSurface className="p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
                <div>
                  <h2 className="font-serif text-xl text-[var(--jp-ink)]">
                    Enroll to unlock study materials
                  </h2>
                  <p className="mt-1 text-sm text-[var(--jp-muted)]">
                    Module workbooks and printable lesson sheets are included with the Sound of Devotion course.
                  </p>
                </div>
              </div>
              <PortalLinkButton href="/sound-of-devotion/recorded-foundation" variant="primary">
                Explore Course
              </PortalLinkButton>
            </div>
          </PortalSurface>
        ) : null}

        {pdfs.status === "ready" && !pdfs.enrolled && !pdfs.ownsBook && <BookOffer className="text-[var(--jp-ink)]" />}
        {pdfs.status === "ready" && (pdfs.hasLevel2 ? <Level2Resources files={pdfs.level2} onOpen={openLevel2} /> : <Level2Invitation />)}
      </div>

      <PdfPreviewModal
        target={previewPdf?.target ?? null}
        onClose={() => setPreviewPdf(null)}
        onDownload={
          previewPdf
            ? () =>
                void accessPdf(
                  {
                    id: previewPdf.resourceId,
                    module_id: previewPdf.moduleId,
                    lesson_id: previewPdf.lessonId,
                    title: previewPdf.target.title,
                    file_name: previewPdf.target.fileName,
                  },
                  previewPdf.scope,
                  "download",
                  previewPdf.courseId,
                )
            : undefined
        }
      />
    </StudentShell>
  );
}
