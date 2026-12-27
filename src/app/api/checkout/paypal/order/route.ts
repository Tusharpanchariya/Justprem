import { NextResponse } from "next/server";
import { requirePayableOrder, updateCheckoutPayment } from "@/lib/checkoutConsent";

type PayPalOrder = {
  id?: string;
  status?: string;
  details?: Array<{ description?: string }>;
};

const paypalApiBaseUrl =
  process.env.PAYPAL_ENVIRONMENT === "sandbox"
    ? "https://api-m.sandbox.paypal.com"
    : "https://api-m.paypal.com";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unable to process the PayPal request.";
}

function getPayPalCredentials() {
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("PayPal is not configured. Add the PayPal client ID and client secret to the server environment.");
  }

  return { clientId, clientSecret };
}

async function getPayPalAccessToken() {
  const { clientId, clientSecret } = getPayPalCredentials();
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(`${paypalApiBaseUrl}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("PayPal authentication failed. Check the PayPal environment and credentials.");
  }

  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("PayPal did not return an access token.");
  }

  return data.access_token;
}

export async function POST(request: Request) {
  try {
    const { consentId: acceptedId } = (await request.json()) as { consentId?: string };
    const { consentId, total, snapshot } = await requirePayableOrder(acceptedId, "paypal");
    const { items, subtotal, deliveryFee, discount, paypalFee } = snapshot;
    const accessToken = await getPayPalAccessToken();
    const response = await fetch(`${paypalApiBaseUrl}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "PayPal-Request-Id": crypto.randomUUID(),
      },
      body: JSON.stringify({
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
      }),
      cache: "no-store",
    });

    const order = (await response.json()) as PayPalOrder;
    if (!response.ok || !order.id) {
      throw new Error(order.details?.[0]?.description || "PayPal could not create the order.");
    }
    await updateCheckoutPayment(consentId, { provider: "paypal", status: "awaiting_payment", reference: order.id });

    return NextResponse.json({ id: order.id });
  } catch (error) {
    console.error("PayPal order creation error:", error);
    return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 });
  }
}
