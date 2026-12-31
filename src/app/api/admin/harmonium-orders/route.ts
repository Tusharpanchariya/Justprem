import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireAdminApi } from "@/lib/auth/adminGuard";
import {
  getGoogleSheetWebhookConfig,
  listHarmoniumOrdersFromDb,
  syncAllHarmoniumOrdersToGoogleSheet,
  syncHarmoniumOrderById,
} from "@/lib/googleSheetsOrders";
import { confirmBankTransfer, openOrder } from "@/lib/academy/orders";
import { displayPrice, transferCode } from "@/lib/academy/courseCheckout";
import { transferArrivedEmail } from "@/lib/academy/transferEmail";
import { sendTransactionalEmails } from "@/lib/mailer";

export const runtime = "nodejs";

function getServiceDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function GET(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  try {
    const orders = await listHarmoniumOrdersFromDb(500);
    const config = getGoogleSheetWebhookConfig();

    const paid = orders.filter((o) => o.paymentStatus === "paid");
    const awaitingPayment = orders.filter((o) => o.paymentStatus === "awaiting_payment");
    const pending = orders.filter((o) => o.paymentStatus !== "paid" && o.paymentStatus !== "awaiting_payment");
    const revenueEur = paid.reduce((sum, o) => sum + Number(o.orderTotal || 0), 0);

    return NextResponse.json({
      config: {
        configured: config.configured,
        sheetUrl: config.sheetUrl || null,
      },
      summary: {
        total: orders.length,
        paid: paid.length,
        awaitingPayment: awaitingPayment.length,
        pending: pending.length,
        revenueEur,
      },
      orders,
    });
  } catch (error) {
    console.error("GET /api/admin/harmonium-orders error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load harmonium orders." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi(request);
  if (!guard.ok) return guard.response;

  try {
    const body = (await request.json()) as { action?: string; orderId?: string };

    if (body.action === "sync_sheet") {
      const config = getGoogleSheetWebhookConfig();
      if (!config.configured) {
        return NextResponse.json(
          {
            error:
              "GOOGLE_SHEETS_HARMONIUM_WEBHOOK_URL is not configured yet. Follow the 2-minute Google Apps Script setup to connect your sheet.",
          },
          { status: 400 },
        );
      }
      const result = await syncAllHarmoniumOrdersToGoogleSheet();
      return NextResponse.json({ ok: true, ...result });
    }

    if (body.action === "confirm_wise" && body.orderId) {
      const db = getServiceDb();
      if (!db) {
        return NextResponse.json({ error: "Supabase service credentials are missing." }, { status: 503 });
      }

      const { data: orderRow, error: orderErr } = await db
        .from("checkout_orders")
        .select("id, payment_provider, payment_status, payment_reference, customer_email, customer_snapshot, order_snapshot, order_total, currency")
        .eq("id", body.orderId)
        .maybeSingle();

      if (orderErr || !orderRow) {
        return NextResponse.json({ error: "Harmonium order not found." }, { status: 404 });
      }

      if (orderRow.payment_status === "paid") {
        await openOrder(db, orderRow.id);
        await syncHarmoniumOrderById(orderRow.id);
        return NextResponse.json({ ok: true, alreadyPaid: true });
      }

      if (orderRow.payment_status === "refunded") {
        return NextResponse.json({ error: "This order was refunded." }, { status: 409 });
      }
      if (orderRow.payment_provider === "wise") {
        // Level 1 opens with every paid harmonium.
        await confirmBankTransfer(db, orderRow.id);
      } else {
        const { error: updateErr } = await db.from("checkout_orders").update({ payment_status: "paid" }).eq("id", orderRow.id);
        if (updateErr) {
          return NextResponse.json({ error: "Failed to update the payment status." }, { status: 500 });
        }
        await openOrder(db, orderRow.id);
      }

      // The buyer hears that the money has come.
      const customer = orderRow.customer_snapshot as { name?: string } | null;
      const sent = await sendTransactionalEmails([
        transferArrivedEmail({
          to: orderRow.customer_email,
          name: customer?.name,
          items: ((orderRow.order_snapshot as { items?: { name: string; quantity: number }[] })?.items ?? []).map((item) => `${item.name} x${item.quantity}`).join(", "),
          amount: displayPrice(Number(orderRow.order_total), orderRow.currency),
          code: transferCode(orderRow.id),
        }),
      ]);
      const emailSent = sent.ok;
      if (!sent.ok) console.error("Payment arrived email:", sent.errors);

      await syncHarmoniumOrderById(orderRow.id);
      return NextResponse.json({ ok: true, emailSent });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (error) {
    console.error("POST /api/admin/harmonium-orders error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Action failed." },
      { status: 500 },
    );
  }
}
