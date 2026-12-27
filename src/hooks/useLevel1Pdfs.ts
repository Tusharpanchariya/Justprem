"use client";

import { useEffect, useState } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { LEVEL_1_PDFS } from "@/lib/student/level1Pdfs";

export type Level1PdfState = { status: "loading" | "ready" | "failed"; enrolled: boolean; available: ReadonlySet<string> };

/** The Level 1 PDFs this student can open: bought the course, and the file is in place. */
export function useLevel1Pdfs(): Level1PdfState {
  const [state, setState] = useState<Level1PdfState>({ status: "loading", enrolled: false, available: new Set() });

  useEffect(() => {
    let closed = false;
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/pdfs");
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { enrolled: boolean; available: string[] };
        if (!closed) setState({ status: "ready", enrolled: data.enrolled, available: new Set(data.available) });
      } catch {
        if (!closed) setState((now) => ({ ...now, status: "failed" }));
      }
    })();
    return () => {
      closed = true;
    };
  }, []);

  return state;
}

export const findLevel1Pdf = (key: string) => LEVEL_1_PDFS.find((pdf) => pdf.key === key);
