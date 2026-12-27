/** Lessons are no longer copied to the device: they play only inside the website. */
export function GET() {
  return Response.json({ error: "Lessons can only be watched on the website." }, { status: 410 });
}
