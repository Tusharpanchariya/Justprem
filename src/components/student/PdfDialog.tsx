"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { PdfViewer } from "@/components/student/PdfViewer";
import type { Level1Pdf, PdfLanguage } from "@/lib/student/level1Pdfs";

/** A PDF in a window over the page. */
export function PdfDialog({ pdf, languages, onClose }: { pdf: Level1Pdf; languages?: PdfLanguage[]; onClose: () => void }) {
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
      <PdfViewer pdf={pdf} languages={languages} />
    </dialog>
  );
}
