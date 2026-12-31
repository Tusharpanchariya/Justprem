"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Globe, Loader2, Minus, Plus } from "lucide-react";
import { loadPdfViewer, openPdf, type PdfLoading, type PdfPages } from "@/lib/student/pdfjs";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LEVEL_1_LESSON_PDFS, PDF_LANGUAGES, type Level1Pdf, type PdfLanguage } from "@/lib/student/level1Pdfs";

export const pdfUrl = (key: string, language?: PdfLanguage) => `/api/student/pdfs/${encodeURIComponent(key)}${language ? `?lang=${language}` : ""}`;

/** The language a student chose for one PDF opens the next PDF too, until the language of the website changes. */
const LANGUAGE_STORE = "jp-pdf-language";
const PDF_OF_SITE: Record<string, string> = { zh: "zh-Hans" };
const NO_LANGUAGES: PdfLanguage[] = [];
export function rememberedLanguage(site: string) {
  try {
    const [of, language] = (window.localStorage.getItem(LANGUAGE_STORE) ?? "").split(":");
    if (of === site && language) return language;
  } catch {}
  return PDF_OF_SITE[site] ?? site;
}

const NEW_TAB = 2;
const TOOL =
  "inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 px-2 text-sm text-[var(--jp-ink)] transition-colors hover:text-[var(--jp-copper-ink)]";

/** Links to the old shop address open the same harmonium on this site. */
const currentAddress = (url: string) =>
  url.replace(/^https?:\/\/(?:www\.)?justprem\.shop\/(harmoniums(?:\/|$))/i, (_match, path: string) => `${window.location.origin}/${path}`);

/** A PDF inside the page, with its links and tabs working, on phones too. */
export function PdfViewer({ pdf, page = 1, languages = NO_LANGUAGES }: { pdf: Level1Pdf; page?: number; languages?: PdfLanguage[] }) {
  const container = useRef<HTMLDivElement>(null);
  const viewer = useRef<PdfPages>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState(page);
  const [total, setTotal] = useState(0);
  const { language: site, open: languagesOpen } = useLanguage();
  const [chosen, setChosen] = useState<{ site: string; language: string }>();
  const wanted = chosen?.site === site ? chosen.language : rememberedLanguage(site);
  const language = languages.find((id) => id === wanted);
  /** Another language opens at the page that is being read: every language has the same pages. */
  const startPage = useRef(page);

  useEffect(() => {
    const box = container.current;
    if (!box) return;
    let closed = false;
    let loading: PdfLoading | undefined;
    const pages = document.createElement("div");
    pages.className = "pdfViewer";
    box.replaceChildren(pages);
    const events = new AbortController();

    void (async () => {
      try {
        const reading = openPdf(pdfUrl(pdf.key, language), languagesOpen && LEVEL_1_LESSON_PDFS.some((item) => item.key === pdf.key));
        reading.then((early) => (closed ? early.destroy() : undefined)).catch(() => {}); // a failure is shown below
        const { EventBus, PDFLinkService, PDFViewer } = await loadPdfViewer();
        if (closed) return;
        const eventBus = new EventBus();
        const linkService = new PDFLinkService({ eventBus, externalLinkTarget: NEW_TAB });
        const addLink = linkService.addLinkAttributes.bind(linkService);
        linkService.addLinkAttributes = (link, url, newWindow) => addLink(link, currentAddress(url), newWindow);
        const view = new PDFViewer({ container: box, viewer: pages, eventBus, linkService, annotationEditorMode: -1, abortSignal: events.signal });
        linkService.setViewer(view);
        eventBus.on("pagesinit", () => {
          view.currentScaleValue = "page-width";
          view.currentPageNumber = startPage.current;
          viewer.current = view;
          setState("ready");
        });
        eventBus.on("pagechanging", (event) => setCurrent(event.pageNumber));

        loading = await reading;
        if (closed) return void loading.destroy();
        const file = await loading.promise;
        if (closed) return;
        setTotal(file.numPages);
        view.setDocument(file);
        linkService.setDocument(file);
      } catch (error) {
        if (closed) return;
        console.error("PDF could not be opened:", error);
        setState("failed");
      }
    })();

    // Turning a phone, or opening the menu, fits the page to the new width.
    let width = box.clientWidth;
    const resize = new ResizeObserver(() => {
      if (box.clientWidth === width) return;
      width = box.clientWidth;
      if (viewer.current && width) viewer.current.currentScaleValue = "page-width";
    });
    resize.observe(box);

    return () => {
      closed = true;
      events.abort();
      resize.disconnect();
      viewer.current = null;
      void loading?.destroy();
    };
  }, [pdf.key, language, languagesOpen, attempt]);

  const retry = () => {
    setState("loading");
    setAttempt((count) => count + 1);
  };

  const choose = (id: string) => {
    startPage.current = current;
    try {
      window.localStorage.setItem(LANGUAGE_STORE, `${site}:${id}`);
    } catch {
      // Private browsing: the choice then lasts as long as this PDF is open.
    }
    setState("loading");
    setChosen({ site, language: id });
  };
  const download = pdfUrl(pdf.key, language);

  return (
    <section aria-label={pdf.title} className="jp-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-[var(--jp-border)] px-3">
        <p className="min-w-0 flex-1 basis-48 truncate py-2 text-sm font-semibold text-[var(--jp-ink)]">{pdf.title}</p>
        <div className="flex items-center">
          {languages.length > 0 && (
            <label className="relative inline-flex h-11 items-center gap-1.5 px-2 text-sm text-[var(--jp-ink)] transition-colors hover:text-[var(--jp-copper-ink)]">
              <Globe aria-hidden="true" className="h-4 w-4" />
              <span className="sr-only">Language of this PDF</span>
              <select value={language ?? "en"} onChange={(event) => choose(event.target.value)} className="h-11 cursor-pointer bg-transparent pr-1 text-sm">
                <option value="en">English</option>
                {PDF_LANGUAGES.filter((item) => languages.includes(item.id)).map((item) => (
                  <option key={item.id} value={item.id} lang={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
          )}
          {total > 0 && (
            <span className="px-2 text-sm tabular-nums text-[var(--jp-muted)]" aria-live="polite">
              {current} / {total}
            </span>
          )}
          <button type="button" className={TOOL} aria-label="Smaller" disabled={state !== "ready"} onClick={() => viewer.current?.decreaseScale()}>
            <Minus aria-hidden="true" className="h-4 w-4" />
          </button>
          <button type="button" className={TOOL} aria-label="Larger" disabled={state !== "ready"} onClick={() => viewer.current?.increaseScale()}>
            <Plus aria-hidden="true" className="h-4 w-4" />
          </button>
          <a href={`${download}${language ? "&" : "?"}download`} className={TOOL} aria-label={`Download ${pdf.title}`}>
            <Download aria-hidden="true" className="h-4 w-4" />
            <span className="hidden sm:inline">Download</span>
          </a>
        </div>
      </div>

      <div className="relative h-[78dvh] min-h-96 bg-[var(--jp-surface-soft)]">
        <div ref={container} tabIndex={0} className="jp-pdf absolute inset-0 overflow-auto" />
        {state === "loading" && (
          <div role="status" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-3 text-sm text-[var(--jp-muted)]">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Opening the PDF
          </div>
        )}
        {state === "failed" && (
          <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[var(--jp-surface-soft)] p-6 text-center text-[var(--jp-ink)]">
            The PDF did not open. Please check your connection.
            <button type="button" onClick={retry} className="jp-button jp-button--secondary">Try again</button>
          </div>
        )}
      </div>
    </section>
  );
}

/** The first page of a book as its cover picture. */
export function PdfCover({ pdfKey }: { pdfKey: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let closed = false;
    let loading: PdfLoading | undefined;
    void (async () => {
      try {
        loading = await openPdf(pdfUrl(pdfKey));
        if (closed) return void loading.destroy();
        const cover = await (await loading.promise).getPage(1);
        const target = canvas.current;
        if (closed || !target) return;
        const viewport = cover.getViewport({ scale: 480 / cover.getViewport({ scale: 1 }).width });
        target.width = viewport.width;
        target.height = viewport.height;
        await cover.render({ canvas: target, viewport }).promise;
        if (!closed) setShown(true);
      } catch {
        // The green ground stays, with the title beside it.
      }
    })();
    return () => {
      closed = true;
      void loading?.destroy();
    };
  }, [pdfKey]);

  return (
    <span className="block aspect-[1/1.414] w-full overflow-hidden bg-[var(--jp-deep)] shadow-md">
      <canvas ref={canvas} aria-hidden="true" className={`h-full w-full object-cover transition-opacity duration-500 ${shown ? "opacity-100" : "opacity-0"}`} />
    </span>
  );
}
