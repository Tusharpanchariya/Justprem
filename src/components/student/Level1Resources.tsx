"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { EssentialMantras } from "@/components/student/EssentialMantras";
import { PdfDialog } from "@/components/student/PdfDialog";
import { PdfCover, pdfUrl } from "@/components/student/PdfViewer";
import { PortalBanner, PortalEmptyState, PortalLoadingSkeleton, PortalSurface } from "@/components/student/PortalUI";
import { COURSE_MODULES } from "@/data/courseData";
import { findLevel1Pdf, useLevel1Pdfs } from "@/hooks/useLevel1Pdfs";
import { ESSENTIAL_MANTRAS, LEVEL_1_BOOK_COVERS, LEVEL_1_LESSON_PDFS, LEVEL_1_STUDY_BOOK, WEEKLY_PDFS, type Level1Pdf } from "@/lib/student/level1Pdfs";

/** The study book, the lesson PDFs in five sections with the names and the order of My Courses, then the Level One book. */
export function Level1Resources() {
  const { status, enrolled, available, languages } = useLevel1Pdfs();
  const asked = useSearchParams().get("pdf");
  const [open, setOpen] = useState<Level1Pdf | null>(null);
  const weekly = WEEKLY_PDFS.filter((pdf) => available.has(pdf.key));
  const covers = LEVEL_1_BOOK_COVERS.filter((pdf) => available.has(pdf.key));

  // "Open the PDF" in the Kirtan Guide leads here.
  useEffect(() => {
    if (status !== "ready" || !asked || !available.has(asked)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(findLevel1Pdf(asked) ?? null);
  }, [status, asked, available]);

  if (status === "loading") return <PortalLoadingSkeleton rows={3} />;
  if (status === "failed") return <PortalBanner tone="danger">The PDFs could not be loaded. Please reload the page.</PortalBanner>;
  if (!available.size) {
    return enrolled ? <PortalEmptyState icon={<FileText className="h-5 w-5" />} title="The books and lesson PDFs will be here soon" /> : null;
  }

  return (
    <div className="space-y-9">
      {weekly.length > 0 && (
        <section aria-labelledby="kirtan-of-the-week">
          <h2 id="kirtan-of-the-week" className="font-serif text-xl text-[var(--jp-ink)] sm:text-2xl">Kirtan of the week</h2>
          <PortalSurface className="mt-3 divide-y divide-[var(--jp-border)]">
            {weekly.map((pdf) => <PdfRow key={pdf.key} pdf={pdf} onOpen={setOpen} />)}
          </PortalSurface>
        </section>
      )}

      {available.has(LEVEL_1_STUDY_BOOK.key) && (
        <PortalSurface>
          <PdfRow pdf={LEVEL_1_STUDY_BOOK} onOpen={setOpen} />
        </PortalSurface>
      )}

      {COURSE_MODULES.map((module, index) => {
        const pdfs = LEVEL_1_LESSON_PDFS.filter((pdf) => pdf.moduleId === `module-${index + 1}` && available.has(pdf.key));
        if (!pdfs.length) return null;
        return (
          <section key={module.title} aria-labelledby={`pdfs-${index + 1}`}>
            <h2 id={`pdfs-${index + 1}`} className="font-serif text-xl text-[var(--jp-ink)] sm:text-2xl">
              <span className="mr-3 text-[var(--jp-copper-ink)]">{index + 1}</span>
              {module.title}
            </h2>
            <PortalSurface className="mt-3 divide-y divide-[var(--jp-border)]">
              {pdfs.map((pdf) => <PdfRow key={pdf.key} pdf={pdf} onOpen={setOpen} />)}
            </PortalSurface>
          </section>
        );
      })}

      {available.has(ESSENTIAL_MANTRAS.key) && (
        <section aria-labelledby="essential-mantras">
          <h2 id="essential-mantras" className="font-serif text-xl text-[var(--jp-ink)] sm:text-2xl">Essential Mantras</h2>
          <EssentialMantras heading={false} onOpen={() => setOpen(ESSENTIAL_MANTRAS)} className="mt-3" />
        </section>
      )}

      {covers.length > 0 && (
        <section aria-labelledby="level-one-book">
          <h2 id="level-one-book" className="font-serif text-2xl text-[var(--jp-ink)]">Your Level One book. Choose the cover you love.</h2>
          <ul className="mt-5 grid max-w-xl grid-cols-2 gap-5 sm:gap-8">
            {covers.map((book) => (
              <li key={book.key}>
                <button type="button" onClick={() => setOpen(book)} aria-label={`Open ${book.title}. ${book.description}`} className="group block w-full cursor-pointer transition-transform duration-300 hover:-translate-y-1">
                  <PdfCover pdfKey={book.key} />
                </button>
                <h3 className="mt-3 font-semibold text-[var(--jp-ink)]">{book.title}</h3>
                <p className="mt-1 text-sm text-[var(--jp-muted)]">{book.description}</p>
                <a href={`${pdfUrl(book.key)}?download`} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--jp-copper-ink)] hover:underline">
                  <Download aria-hidden="true" className="h-4 w-4" /> Download
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {open && <PdfDialog pdf={open} languages={languages[open.key]} onClose={() => setOpen(null)} />}
    </div>
  );
}

function PdfRow({ pdf, onOpen }: { pdf: Level1Pdf; onOpen: (pdf: Level1Pdf) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(pdf)}
      className="flex min-h-12 w-full cursor-pointer items-center gap-3.5 px-5 py-3 text-left text-base text-[var(--jp-ink)] transition-colors hover:bg-[var(--jp-surface-soft)]"
    >
      <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
      <span>
        {pdf.title}
        {pdf.description && <span className="block text-sm text-[var(--jp-muted)]">{pdf.description}</span>}
      </span>
    </button>
  );
}
