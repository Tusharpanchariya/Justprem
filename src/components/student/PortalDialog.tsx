"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** A window over the page. Escape and the cross close it, and the keyboard focus stays inside. */
export function PortalDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog
      ref={dialog}
      onClose={(event) => event.target === event.currentTarget && onClose()}
      aria-label={title}
      className="jp-surface m-auto max-h-[94dvh] w-[min(46rem,calc(100vw-1rem))] max-w-none overflow-y-auto p-5 text-[var(--jp-ink)] shadow-2xl backdrop:bg-black/55 sm:p-8"
    >
      <div className="mb-5 flex items-start justify-between gap-4 border-b border-[var(--jp-border)] pb-3">
        <h2 className="pt-1.5 font-serif text-2xl leading-tight">{title}</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--jp-muted)] hover:bg-[var(--jp-surface-soft)]">
          <X aria-hidden="true" className="h-5 w-5" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export const FIELD = "mt-1.5 min-h-11 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-base text-[var(--jp-ink)]";
export const TEXT_FIELD = "mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] p-3 text-base leading-relaxed text-[var(--jp-ink)]";
export const LABEL = "block text-sm font-semibold text-[var(--jp-ink)]";
