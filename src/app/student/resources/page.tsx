"use client";

import { BookOffer } from "@/components/course/BookOffer";
import { Level2Invitation, LEVEL_2_PREPARING_TEXT } from "@/components/student/Level2Invitation";
import { useLevel1Pdfs, type Level2Pdf } from "@/hooks/useLevel1Pdfs";
import { LEVEL_2_ID } from "@/lib/coursePricing";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Eye, FileText, Lock, Search } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { Level1Resources } from "@/components/student/Level1Resources";
import { PdfPreviewModal, formatPdfBytes, type PdfPreviewTarget } from "@/components/student/PdfPreviewModal";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalEmptyState,
  PortalLinkButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";

type ResourceItem = {
  id: string;
  scope?: "module" | "lesson";
  module_id?: string;
  lesson_id?: string | null;
  title: string;
  description?: string | null;
  resource_type?: string;
  file_name: string;
  file_size_bytes: number;
};

type DashboardModulesResponse = {
  mode: "local_preview" | "authenticated";
  enrolled: boolean;
  course: { id: string; title: string };
  profile?: { fullName?: string; avatarUrl?: string | null };
  modules: Array<{
    id: string;
    module_number: string;
    title: string;
    resources: ResourceItem[];
    lessonResources?: ResourceItem[];
    lessons: Array<{ id: string; lesson_number: string; title: string; resourceCount: number }>;
  }>;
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
  const [search, setSearch] = useState("");
  const [selectedModuleId, setSelectedModuleId] = useState("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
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
        router.push("/auth/login?next=/student/resources");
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
    setBusyKey(`${item.id}:${disposition}`);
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
    } finally {
      setBusyKey(null);
    }
  };

  const openLevel2 = (file: Level2Pdf) =>
    void accessPdf({ id: file.id, title: file.title, module_id: file.moduleId, lesson_id: file.lessonId, file_name: `${file.title}.pdf`, file_size_bytes: 0 }, file.scope, "preview", LEVEL_2_ID);

  const filteredModules = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.modules
      .filter((m) => selectedModuleId === "all" || m.id === selectedModuleId)
      .map((m) => {
        const modRes = m.resources.filter(
          (r) =>
            !q ||
            r.title.toLowerCase().includes(q) ||
            r.file_name.toLowerCase().includes(q) ||
            (r.description || "").toLowerCase().includes(q),
        );
        const lesRes = (m.lessonResources || []).filter(
          (r) =>
            !q ||
            r.title.toLowerCase().includes(q) ||
            r.file_name.toLowerCase().includes(q) ||
            (r.description || "").toLowerCase().includes(q),
        );
        return { ...m, filteredModuleResources: modRes, filteredLessonResources: lesRes };
      });
  }, [data, search, selectedModuleId]);

  const totalVisiblePdfs = filteredModules.reduce(
    (sum, m) => sum + m.filteredModuleResources.length + m.filteredLessonResources.length,
    0,
  );

  const hasOtherPdfs = Boolean(data?.modules.some((m) => m.resources.length > 0 || (m.lessonResources?.length ?? 0) > 0));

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
          actions={
            data?.enrolled && hasOtherPdfs ? (
              <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1 sm:w-56">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--jp-muted)]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search PDFs..."
                    aria-label="Search course resources"
                    className="w-full border border-[var(--jp-border)] bg-[var(--jp-surface)] pl-9 pr-3 text-sm"
                  />
                </div>
                <select
                  value={selectedModuleId}
                  onChange={(e) => setSelectedModuleId(e.target.value)}
                  aria-label="Filter by module"
                  className="w-full max-w-full border border-[var(--jp-border)] bg-[var(--jp-surface)] px-3 text-sm sm:w-56"
                >
                  <option value="all">All Modules</option>
                  {data.modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      Module {m.module_number}: {m.title}
                    </option>
                  ))}
                </select>
              </div>
            ) : undefined
          }
        />

        {notice && <PortalBanner tone="warning">{notice}</PortalBanner>}

        {!search && selectedModuleId === "all" && <Level1Resources />}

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
        ) : !hasOtherPdfs ? null : totalVisiblePdfs === 0 ? (
          <PortalEmptyState
            icon={<FileText className="h-5 w-5" />}
            title="No matching PDFs found"
            description="Try clearing your search or selecting All Modules."
          />
        ) : (
          <div className="space-y-6">
            <h2 className="font-serif text-2xl text-[var(--jp-ink)]">More study guides</h2>
            {filteredModules.map((mod) => {
              const lessonLookup = new Map(mod.lessons.map((l) => [l.id, l]));
              const modCount = mod.filteredModuleResources.length + mod.filteredLessonResources.length;
              if (modCount === 0 && (search || selectedModuleId === "all")) return null;

              return (
                <PortalSurface key={mod.id} className="overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--jp-border)] bg-[var(--jp-surface-soft)]/45 px-6 py-4">
                    <div>
                      <p className="jp-notation text-xs font-semibold uppercase tracking-[0.16em] text-[var(--jp-copper-ink)]">
                        Module {mod.module_number}
                      </p>
                      <h2 className="mt-0.5 font-serif text-xl text-[var(--jp-ink)]">{mod.title}</h2>
                    </div>
                    <PortalBadge variant="neutral">
                      {modCount} {modCount === 1 ? "PDF" : "PDFs"}
                    </PortalBadge>
                  </div>

                  {modCount === 0 ? (
                    <p className="px-6 py-5 text-sm text-[var(--jp-muted)]">
                      No PDFs uploaded for this module yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[var(--jp-border)]">
                      {mod.filteredModuleResources.map((resFile) => (
                        <div
                          key={resFile.id}
                          className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 items-start gap-3.5">
                            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[var(--jp-ink)]">{resFile.title}</p>
                                <PortalBadge variant="copper">Module Workbook</PortalBadge>
                              </div>
                              {resFile.description && (
                                <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">
                                  {resFile.description}
                                </p>
                              )}
                              <p className="jp-notation mt-1 truncate text-xs text-[var(--jp-muted)]">
                                {resFile.file_name} · {formatPdfBytes(resFile.file_size_bytes)}
                              </p>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <PortalButton
                              variant="secondary"
                              size="sm"
                              disabled={busyKey !== null}
                              onClick={() => void accessPdf(resFile, "module", "preview")}
                            >
                              <Eye className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                              Preview
                            </PortalButton>
                            <PortalButton
                              variant="primary"
                              size="sm"
                              disabled={busyKey !== null}
                              onClick={() => void accessPdf(resFile, "module", "download")}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </PortalButton>
                          </div>
                        </div>
                      ))}

                      {mod.filteredLessonResources.map((resFile) => {
                        const les = resFile.lesson_id ? lessonLookup.get(resFile.lesson_id) : undefined;
                        return (
                          <div
                            key={resFile.id}
                            className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-center"
                          >
                            <div className="flex min-w-0 items-start gap-3.5">
                              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent-ink)]" />
                              <div className="min-w-0">
                                {les && (
                                  <Link
                                    href={`/student/courses/${data?.course.id || "recorded-bhakti-foundation"}/lessons/${les.id}`}
                                    className="jp-notation text-xs font-semibold text-[var(--jp-copper-ink)] hover:underline"
                                  >
                                    Lesson {les.lesson_number}: {les.title}
                                  </Link>
                                )}
                                <p className="mt-0.5 text-sm font-semibold text-[var(--jp-ink)]">{resFile.title}</p>
                                {resFile.description && (
                                  <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">
                                    {resFile.description}
                                  </p>
                                )}
                                <p className="jp-notation mt-1 truncate text-xs text-[var(--jp-muted)]">
                                  {resFile.file_name} · {formatPdfBytes(resFile.file_size_bytes)}
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <PortalButton
                                variant="secondary"
                                size="sm"
                                disabled={busyKey !== null}
                                onClick={() => void accessPdf(resFile, "lesson", "preview")}
                              >
                                <Eye className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                                Preview
                              </PortalButton>
                              <PortalButton
                                variant="primary"
                                size="sm"
                                disabled={busyKey !== null}
                                onClick={() => void accessPdf(resFile, "lesson", "download")}
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download
                              </PortalButton>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </PortalSurface>
              );
            })}
          </div>
        )}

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
                    file_size_bytes: 0,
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
