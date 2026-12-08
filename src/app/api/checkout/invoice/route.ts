import { NextRequest, NextResponse } from "next/server";
import { generateVerifiedInvoicePdfForOrder } from "@/lib/orderConfirmation";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const consentId = searchParams.get("consent_id")?.trim() || "";
    const paymentId = searchParams.get("payment_id")?.trim() || "";
    const method = searchParams.get("method")?.trim() || null;

    if (!consentId || !paymentId) {
      return NextResponse.json({ error: "Missing order consent_id or payment_id." }, { status: 400 });
    }

    const pdf = await generateVerifiedInvoicePdfForOrder({
      consentId,
      paymentId,
      paymentMethod: method,
    });

    return new NextResponse(new Uint8Array(pdf.content), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${pdf.filename}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to generate PDF invoice.";
    return NextResponse.json({ error: message }, { status: 403 });
  }
}
