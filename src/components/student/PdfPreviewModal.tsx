"use client";

import { useEffect, useRef } from "react";
import { Download, ExternalLink, FileText, X } from "lucide-react";

export type PdfPreviewTarget = {
  url: string;
  title: string;
  fileName: string;
};

export function formatPdfBytes(bytes: number | undefined | null): string {
  if (!bytes || bytes <= 0) return "PDF";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PdfPreviewModal({
  target,
  onClose,
  onDownload,
}: {
  target: PdfPreviewTarget | null;
  onClose: () => void;
  onDownload?: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!target) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prev?.focus();
    };
  }, [target, onClose]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${target.title}`}
      onClick={onClose}
    >
      <div
        className="flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] shadow-2xl sm:h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--jp-border)] px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <FileText className="h-4 w-4 shrink-0 text-[var(--jp-copper-ink)]" />
            <div className="min-w-0">
              <p className="truncate font-serif text-base text-[var(--jp-ink)]">{target.title}</p>
              <p className="truncate text-xs text-[var(--jp-muted)]">{target.fileName}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="jp-button jp-button--primary jp-button--sm"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
            )}
            <a
              href={target.url}
              target="_blank"
              rel="noopener noreferrer"
              className="jp-button jp-button--secondary jp-button--sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open PDF
            </a>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] transition hover:border-[var(--jp-accent)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-[var(--jp-border)] bg-[var(--jp-surface-soft)] px-4 py-2 text-xs text-[var(--jp-muted)] sm:hidden">
          On mobile, tap <strong>Open PDF</strong> above if scrolling is limited in preview.
        </div>

        <div className="flex-1 bg-[var(--jp-surface-soft)]">
          <iframe
            src={target.url}
            title={target.title}
            className="h-full w-full border-0 bg-white"
          />
        </div>
      </div>
    </div>
  );
}
