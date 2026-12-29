/** PDFs are no longer handed out as files: they open only inside the course. Pages left open from before get this answer. */
export function POST() {
  return Response.json({ error: "PDFs now open inside your course. Please reload this page." }, { status: 410 });
}
