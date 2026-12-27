# PDF viewer

Mozilla PDF.js 6.2.108 (Apache 2.0), the "legacy" build, which also runs on older phones. `pdf_viewer.min.mjs` is its `legacy/web/pdf_viewer.mjs`, minified with esbuild.

Used by `src/components/student/PdfViewer.tsx`. The files are loaded only when a PDF is opened. To update, replace them all from the same `pdfjs-dist` release.
