/** The parts of PDF.js (public/pdfjs) that the site uses. */
export type PdfPage = {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: { canvas: HTMLCanvasElement; viewport: unknown }): { promise: Promise<void>; cancel(): void };
};
export type PdfDocument = { numPages: number; getPage(page: number): Promise<PdfPage> };
export type PdfLoading = { promise: Promise<PdfDocument>; destroy(): Promise<void> };

type PdfLib = { GlobalWorkerOptions: { workerSrc: string }; getDocument(options: Record<string, unknown>): PdfLoading };
type EventBus = { on(name: string, listener: (event: { pageNumber: number }) => void): void };
type LinkService = {
  setViewer(viewer: PdfPages): void;
  setDocument(pdf: PdfDocument | null): void;
  addLinkAttributes(link: HTMLAnchorElement, url: string, newWindow?: boolean): void;
};
export type PdfPages = {
  setDocument(pdf: PdfDocument | null): void;
  currentPageNumber: number;
  currentScaleValue: string;
  increaseScale(): void;
  decreaseScale(): void;
};
type ViewerLib = {
  EventBus: new () => EventBus;
  PDFLinkService: new (options: { eventBus: EventBus; externalLinkTarget: number }) => LinkService;
  PDFViewer: new (options: Record<string, unknown>) => PdfPages;
};

const FOLDER = "/pdfjs";
let lib: Promise<PdfLib> | undefined;
let viewerLib: Promise<ViewerLib> | undefined;

function loadLib() {
  lib ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${FOLDER}/pdf.min.mjs` as string).then((loaded: PdfLib) => {
    loaded.GlobalWorkerOptions.workerSrc = `${FOLDER}/pdf.worker.min.mjs`;
    return loaded;
  });
  lib.catch(() => (lib = undefined)); // a lost connection can be tried again
  return lib;
}

export async function loadPdfViewer() {
  await loadLib(); // the viewer expects it to be there first
  viewerLib ??= import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${FOLDER}/pdf_viewer.min.mjs` as string);
  viewerLib.catch(() => (viewerLib = undefined));
  return viewerLib;
}

/** The lesson PDFs that were read in this visit. They stay in memory only, and leave with the page. */
const files = new Map<string, Promise<ArrayBuffer>>();
const FILES_KEPT = 4;

function readFile(url: string) {
  let file = files.get(url);
  if (!file) {
    file = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`PDF answered ${response.status}`);
      return response.arrayBuffer();
    });
    file.catch(() => files.delete(url)); // a lost connection can be tried again
    files.set(url, file);
    if (files.size > FILES_KEPT) files.delete(files.keys().next().value as string);
  }
  return file;
}

/** Fetches a lesson PDF and the reader ahead of time, so that they open at once. */
export function preparePdf(url: string) {
  void loadPdfViewer().catch(() => {});
  void readFile(url).catch(() => {});
}

/** A lesson PDF, a few MB, is read in one go. A book of almost 50 MB is read piece by piece, so only the pages on screen are loaded. */
export async function openPdf(url: string, whole = false) {
  const [{ getDocument }, file] = await Promise.all([loadLib(), whole ? readFile(url) : null]);
  return getDocument({
    // The reader takes over the bytes it gets, so it gets a copy.
    ...(file ? { data: file.slice(0) } : { url }),
    rangeChunkSize: 512 * 1024,
    disableStream: true,
    disableAutoFetch: true,
    isEvalSupported: false,
    enableXfa: false,
    wasmUrl: `${FOLDER}/wasm/`,
  });
}
