import { languagesOpenForVisitor } from "@/lib/i18n/access";

/** Whether this visitor may use the languages while they are open for some accounts only. */
export async function GET() {
  return Response.json({ open: await languagesOpenForVisitor() }, { headers: { "Cache-Control": "private, no-store" } });
}
