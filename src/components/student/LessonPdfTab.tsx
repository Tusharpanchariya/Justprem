"use client";

import { useState } from "react";
import { PdfViewer } from "@/components/student/PdfViewer";
import { PortalButton } from "@/components/student/PortalUI";
import { findLevel1Pdf } from "@/hooks/useLevel1Pdfs";
import type { LessonPdfLink, PdfLanguage } from "@/lib/student/level1Pdfs";

/** The lesson's PDF, open at the right page. Some lessons also point to a page of the Handbook. */
export function LessonPdfTab({ links, languages }: { links: LessonPdfLink[]; languages: Record<string, PdfLanguage[]> }) {
  const [chosen, setChosen] = useState(0);
  const link = links[chosen] ?? links[0];
  const pdf = findLevel1Pdf(link.key);
  if (!pdf) return null;

  return (
    <div className="jp-lesson-pdf space-y-4">
      {(links.length > 1 || link.key === "handbook") && (
        <div className="flex flex-wrap gap-2">
          {links.map((item, index) => (
            <PortalButton
              key={`${item.key}-${item.page}`}
              size="sm"
              variant={item === link ? "primary" : "secondary"}
              aria-pressed={item === link}
              onClick={() => setChosen(index)}
            >
              {item.label}
            </PortalButton>
          ))}
        </div>
      )}
      <PdfViewer key={`${pdf.key}-${link.page}`} pdf={pdf} page={link.page} languages={languages[pdf.key]} />
    </div>
  );
}
