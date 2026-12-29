const PAGE = new Set(["document", "iframe", "frame", "embed", "object"]);

/**
 * True when a lesson file is opened as a page of its own, where the browser offers to save it, and not by the course's player or reader.
 * Browsers that do not say what a file is for are let through, so no student loses a lesson; sign-in and enrolment are checked either way.
 */
export const openedAsPage = (request: Request) => PAGE.has(request.headers.get("sec-fetch-dest") ?? "");

/** Sends someone who opened a file's address to the place in the course where it belongs. */
export const backToCourse = (path: string) => new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });

const HEADERS = {
  "Content-Type": "application/pdf",
  "Content-Disposition": "inline",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export const pdfFromMemory = (file: Buffer) => new Response(new Uint8Array(file), { headers: { ...HEADERS, "Content-Length": String(file.length) } });

/** Passes a private PDF on, in the small ranges the reader asks for. The storage link itself never reaches the browser. */
export async function pdfFromStorage(request: Request, link: string, saveAs?: string) {
  const range = request.headers.get("range");
  const file = await fetch(link, { headers: range ? { Range: range } : {}, cache: "no-store", signal: request.signal });
  if (file.status === 416) return new Response(null, { status: 416 });
  if (!file.ok || !file.body) return Response.json({ error: "This PDF could not be opened. Please try again." }, { status: 502 });

  const headers = new Headers({ ...HEADERS, "Accept-Ranges": "bytes" });
  if (saveAs) headers.set("Content-Disposition", `attachment; filename="${saveAs}"`);
  for (const name of ["content-length", "content-range"]) {
    const value = file.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(file.body, { status: file.status, headers });
}
