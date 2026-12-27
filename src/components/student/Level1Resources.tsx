"use client";

import { useEffect, useRef, useState } from "react";
import { FileText, X } from "lucide-react";
import { PdfCover, PdfViewer } from "@/components/student/PdfViewer";
import { PortalBanner, PortalEmptyState, PortalLoadingSkeleton, PortalSurface } from "@/components/student/PortalUI";
import { useLevel1Pdfs } from "@/hooks/useLevel1Pdfs";
import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";
import { LEVEL_1_BOOKS, LEVEL_1_LESSON_PDFS, type Level1Pdf } from "@/lib/student/level1Pdfs";

/** The two books and every lesson PDF of Level 1. Level 2 gets its own group later. */
export function Level1Resources() {
  const { status, available } = useLevel1Pdfs();
  const [open, setOpen] = useState<Level1Pdf | null>(null);
  const books = LEVEL_1_BOOKS.filter((pdf) => available.has(pdf.key));
  const lessons = LEVEL_1_LESSON_PDFS.filter((pdf) => available.has(pdf.key));

  return (
    <section aria-labelledby="level-1-pdfs" className="space-y-6">
      <h2 id="level-1-pdfs" className="font-serif text-2xl text-[var(--jp-ink)]">
        {COURSES[LEVEL_1_ID].level} · {COURSES[LEVEL_1_ID].name}
      </h2>

      {status === "loading" && <PortalLoadingSkeleton rows={2} />}
      {status === "failed" && <PortalBanner tone="danger">The PDFs could not be loaded. Please reload the page.</PortalBanner>}
      {status === "ready" && books.length + lessons.length === 0 && (
        <PortalEmptyState icon={<FileText className="h-5 w-5" />} title="The books and lesson PDFs will be here soon" />
      )}

      {books.length > 0 && (
        <ul className="grid gap-5 sm:grid-cols-2">
          {books.map((book) => (
            <li key={book.key}>
              <button type="button" onClick={() => setOpen(book)} className="group flex w-full cursor-pointer items-center gap-5 text-left">
                <span className="w-28 shrink-0 transition-transform duration-300 group-hover:-translate-y-1 sm:w-36"><PdfCover pdfKey={book.key} /></span>
                <span className="min-w-0">
                  <span className="block font-serif text-xl leading-tight text-[var(--jp-ink)]">{book.title}</span>
                  <span className="mt-2 block text-sm leading-relaxed text-[var(--jp-muted)]">{book.description}</span>
                  <span className="mt-3 block text-sm font-semibold text-[var(--jp-accent)] group-hover:underline">Open the book</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {lessons.length > 0 && (
        <div>
          <h3 className="font-serif text-xl text-[var(--jp-ink)]">Lesson PDFs</h3>
          <PortalSurface className="mt-3 divide-y divide-[var(--jp-border)]">
            {lessons.map((pdf) => (
              <button
                key={pdf.key}
                type="button"
                onClick={() => setOpen(pdf)}
                className="flex min-h-12 w-full cursor-pointer items-center gap-3.5 px-5 py-3 text-left text-base text-[var(--jp-ink)] transition-colors hover:bg-[var(--jp-surface-soft)]"
              >
                <FileText aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--jp-copper-ink)]" />
                {pdf.title}
              </button>
            ))}
          </PortalSurface>
        </div>
      )}

      {open && <PdfDialog pdf={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function PdfDialog({ pdf, onClose }: { pdf: Level1Pdf; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-label={pdf.title}
      className="m-auto w-[min(64rem,100vw)] max-w-none bg-transparent p-2 backdrop:bg-black/60 sm:p-4"
    >
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => dialog.current?.close()} className="jp-button jp-button--secondary jp-button--sm">
          <X aria-hidden="true" className="h-4 w-4" /> Close
        </button>
      </div>
      <PdfViewer pdf={pdf} />
    </dialog>
  );
}
