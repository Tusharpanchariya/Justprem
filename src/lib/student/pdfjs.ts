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

/** Reads a PDF piece by piece, so only the pages on screen are loaded. */
export async function openPdf(url: string) {
  const { getDocument } = await loadLib();
  return getDocument({
    url,
    rangeChunkSize: 512 * 1024,
    disableStream: true,
    disableAutoFetch: true,
    isEvalSupported: false,
    enableXfa: false,
    wasmUrl: `${FOLDER}/wasm/`,
  });
}
