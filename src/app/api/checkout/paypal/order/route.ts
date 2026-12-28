import { NextResponse } from "next/server";
import { requirePayableOrder, updateCheckoutPayment } from "@/lib/checkoutConsent";
import { paypalRequest } from "@/lib/payments/paypal";

type PayPalOrder = {
  id?: string;
  status?: string;
  details?: Array<{ description?: string }>;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to process the PayPal request.";
}

export async function POST(request: Request) {
  try {
    const { consentId: acceptedId } = (await request.json()) as { consentId?: string };
    const { consentId, total, snapshot } = await requirePayableOrder(acceptedId, "paypal");
    const { items, subtotal, deliveryFee, discount, paypalFee } = snapshot;
    const { ok, data: order } = await paypalRequest<PayPalOrder>("/v2/checkout/orders", {
      method: "POST",
      body: {
        intent: "CAPTURE",
        purchase_units: [
          {
            amount: {
              currency_code: "EUR",
              value: total.toFixed(2),
              breakdown: {
                item_total: {
                  currency_code: "EUR",
                  value: subtotal.toFixed(2),
                },
                shipping: deliveryFee ? { currency_code: "EUR", value: deliveryFee.toFixed(2) } : undefined,
                handling: paypalFee ? { currency_code: "EUR", value: paypalFee.toFixed(2) } : undefined,
                discount: discount ? { currency_code: "EUR", value: discount.toFixed(2) } : undefined,
              },
            },
            items: items.map((item) => ({
              name: item.name,
              sku: item.id,
              quantity: String(item.quantity),
              unit_amount: {
                currency_code: "EUR",
                value: item.priceEUR.toFixed(2),
              },
            })),
            custom_id: consentId,
          },
        ],
      },
    });

    if (!ok || !order.id) {
      throw new Error(order.details?.[0]?.description || "PayPal could not create the order.");
    }
    await updateCheckoutPayment(consentId, { provider: "paypal", status: "awaiting_payment", reference: order.id });

    return NextResponse.json({ id: order.id });
  } catch (error) {
    console.error("PayPal order creation error:", error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
