"use client";

import { useEffect, useState } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import { LEVEL_1_PDFS, type PdfLanguage } from "@/lib/student/level1Pdfs";

export type Level2Pdf = { id: string; title: string; scope: "module" | "lesson"; moduleId?: string; lessonId?: string | null };

export type Level1PdfState = {
  status: "loading" | "ready" | "failed";
  enrolled: boolean;
  ownsBook: boolean;
  hasLevel2: boolean;
  available: ReadonlySet<string>;
  /** Per PDF, the languages it can open in besides English. */
  languages: Record<string, PdfLanguage[]>;
  level2: Level2Pdf[];
};

type Answer = Omit<Level1PdfState, "status" | "available"> & { available: string[] };

/** The PDFs this student can open: they are theirs, and the file is in place. */
export function useLevel1Pdfs(): Level1PdfState {
  const [state, setState] = useState<Level1PdfState>({ status: "loading", enrolled: false, ownsBook: false, hasLevel2: false, available: new Set(), languages: {}, level2: [] });

  useEffect(() => {
    let closed = false;
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/pdfs");
        if (!response.ok) throw new Error();
        const data = (await response.json()) as Answer;
        if (!closed) setState({ ...data, status: "ready", available: new Set(data.available), languages: data.languages ?? {} });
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
