/** The parts of PDF.js (public/pdfjs) that the site uses. */
export type PdfPage = {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: { canvas: HTMLCanvasElement; viewport: unknown }): { promise: Promise<void>; cancel(): void };
};
export type PdfDocument = { numPages: number; getPage(page: number): Promise<PdfPage> };
export type PdfLoading = { promise: Promise<PdfDocument>; destroy(): Promise<void> };

type RangeTransport = { requestDataRange(begin: number, end: number): void; onDataRange(begin: number, bytes: Uint8Array): void };
type PdfLib = {
  PDFDataRangeTransport: new (length: number, initialData: null) => RangeTransport;
  GlobalWorkerOptions: { workerSrc: string };
  getDocument(options: Record<string, unknown>): PdfLoading;
};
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

/** The parts a PDF is read in. The reading copies have page 1 at the start and the list of pages at the end. */
const PIECE = 256 * 1024;
/** Up to here a PDF is read to its end behind the first page. Of a longer book only the start is read ahead. */
const READ_WHOLE = 12 * 1024 * 1024;
const READ_AHEAD = 12;
const TRIES = 3;

type Copy = { url: string; size: number };
type Reader = { size: number; get(begin: number, end: number): Promise<Uint8Array>; stop(): void };

/** The short-lived link of the reading copy. Null when there is none: the PDF is then read through the website itself. */
async function askCopy(url: string): Promise<Copy | null> {
  const response = await fetch(`${url}${url.includes("?") ? "&" : "?"}link`, { cache: "no-store" });
  if (!response.ok) throw new Error(`PDF answered ${response.status}`);
  const { copy } = (await response.json()) as { copy: Copy | null };
  return copy;
}

/** Reads the first pieces and the last ones together, then the rest from the start on, three at a time. */
function readPieces(url: string, first: Copy): Reader {
  const { size } = first;
  const count = Math.ceil(size / PIECE);
  const pieces = new Map<number, { data: Promise<Uint8Array>; at: number }>();
  const stop = new AbortController();
  let copy = first;

  const fetchPieces = async (from: number, to: number) => {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(copy.url, { headers: { Range: `bytes=${from * PIECE}-${Math.min(size, to * PIECE) - 1}` }, signal: stop.signal });
        if (response.status !== 206) throw new Error(`PDF answered ${response.status}`);
        return new Uint8Array(await response.arrayBuffer());
      } catch (error) {
        if (stop.signal.aborted || attempt === TRIES) throw error;
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
        // A link lives a few hours only.
        const fresh = await askCopy(url).catch(() => null);
        if (fresh?.size === size) copy = fresh;
      }
    }
  };
  const load = (from: number, to: number) => {
    const data = fetchPieces(from, to);
    data.catch(() => {
      for (let i = from; i < to; i++) if (pieces.get(i)?.data === data) pieces.delete(i);
    });
    for (let i = from; i < to; i++) pieces.set(i, { data, at: (i - from) * PIECE });
    return data;
  };

  const start = load(0, Math.min(2, count));
  const tail = Math.max(2, count - 2);
  if (tail < count) void load(tail, count);
  const until = size <= READ_WHOLE ? count : READ_AHEAD;
  const ahead = async () => {
    await start;
    for (let i = 0; i < until && !stop.signal.aborted; i++) if (!pieces.has(i)) await load(i, i + 1);
  };
  for (let i = 0; i < 3; i++) void ahead().catch(() => {});

  return {
    size,
    async get(begin, end) {
      const from = Math.floor(begin / PIECE);
      const to = Math.ceil(end / PIECE);
      for (let i = from; i < to; i++) {
        if (pieces.has(i)) continue;
        let next = i + 1;
        while (next < to && !pieces.has(next)) next++;
        void load(i, next);
      }
      const wanted = Array.from({ length: to - from }, (_, i) => pieces.get(from + i)!);
      const bytes = new Uint8Array(end - begin);
      for (const [i, { data, at }] of wanted.entries()) {
        const place = (from + i) * PIECE;
        const a = Math.max(begin, place);
        const b = Math.min(end, place + PIECE);
        bytes.set((await data).subarray(at + a - place, at + b - place), a - begin);
      }
      return bytes;
    },
    stop: () => stop.abort(),
  };
}

/** The PDFs that were opened in this visit. They stay in memory only, and leave with the page. */
const readers = new Map<string, Promise<Reader | null>>();
const READERS_KEPT = 4;

function readerOf(url: string) {
  let reader = readers.get(url);
  if (!reader) {
    reader = askCopy(url).then((copy) => copy && readPieces(url, copy));
    reader.catch(() => readers.delete(url)); // a lost connection can be tried again
    readers.set(url, reader);
    if (readers.size > READERS_KEPT) {
      const [oldest, left] = readers.entries().next().value!;
      readers.delete(oldest);
      void left.then((old) => old?.stop()).catch(() => {});
    }
  }
  return reader;
}

/** Fetches the start of a PDF and the reader ahead of time, so that they open at once. */
export function preparePdf(url: string) {
  void loadPdfViewer().catch(() => {});
  void readerOf(url).catch(() => {});
}

/** `fast` reads the copy that is made for reading on the website, straight from the storage. */
export async function openPdf(url: string, fast = false): Promise<PdfLoading> {
  const [{ getDocument, PDFDataRangeTransport }, reader] = await Promise.all([loadLib(), fast ? readerOf(url) : null]);
  const settings = {
    rangeChunkSize: 512 * 1024,
    disableStream: true,
    disableAutoFetch: true,
    isEvalSupported: false,
    enableXfa: false,
    wasmUrl: `${FOLDER}/wasm/`,
  };
  if (!reader) return getDocument({ ...settings, url });

  const range = new PDFDataRangeTransport(reader.size, null);
  const loading = getDocument({ ...settings, rangeChunkSize: PIECE, range, length: reader.size });
  range.requestDataRange = (begin, end) => {
    reader.get(begin, end).then(
      (bytes) => range.onDataRange(begin, bytes),
      () => {
        // The reader would wait for ever. This way the page offers to try again.
        readers.delete(url);
        void loading.destroy();
      },
    );
  };
  return loading;
}
