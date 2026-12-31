import { BookOpen, Download } from "lucide-react";
import { pdfUrl } from "@/components/student/PdfViewer";
import { ESSENTIAL_MANTRAS } from "@/lib/student/level1Pdfs";

/** The mantra book as a book: its cover, one line about it, and the way in. */
export function EssentialMantras({ onOpen, heading = true, className = "" }: { onOpen: () => void; heading?: boolean; className?: string }) {
  return (
    <div className={`flex items-start gap-5 border border-[var(--jp-border)] bg-[var(--jp-surface)] p-4 sm:items-center sm:gap-8 sm:p-6 ${className}`}>
      <button type="button" onClick={onOpen} tabIndex={-1} aria-hidden="true" className="w-28 shrink-0 cursor-pointer shadow-md transition-transform duration-300 hover:-translate-y-1 sm:w-40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/book-covers/${ESSENTIAL_MANTRAS.key}.webp`} alt="" width={640} height={943} decoding="async" className="block h-auto w-full" />
      </button>
      <div className="min-w-0">
        {heading && <p className="text-sm text-[var(--jp-copper-ink)]">Essential Mantras</p>}
        <h3 className="font-serif text-xl leading-tight text-[var(--jp-ink)] sm:text-2xl">{ESSENTIAL_MANTRAS.title}</h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-[var(--jp-muted)] sm:text-base">{ESSENTIAL_MANTRAS.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
          <button type="button" onClick={onOpen} className="jp-button jp-button--primary">
            <BookOpen aria-hidden="true" className="h-4 w-4" /> Open the book
          </button>
          <a href={`${pdfUrl(ESSENTIAL_MANTRAS.key)}?download`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--jp-copper-ink)] hover:underline">
            <Download aria-hidden="true" className="h-4 w-4" /> Download
          </a>
        </div>
      </div>
    </div>
  );
}
