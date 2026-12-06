import { NextResponse } from "next/server";
import { requireCheckoutConsent, updateCheckoutPayment } from "@/lib/checkoutConsent";
import { sendOrderEmail } from "@/lib/email";

type StoredWiseOrder = {
  order_id: string;
  order_total: number;
  policy_version: string;
  checkout_orders: {
    customer_email: string;
    order_snapshot: {
      items: Array<{ id: string; name: string; quantity: number; priceEUR: number }>;
      deliveryFee: number;
      discount: number;
      couponCode?: string;
      referralCode?: string | null;
    };
    customer_snapshot: {
      name: string;
      phone: string;
      address: string;
      city: string;
      region: string;
      country: string;
      postalCode: string;
    };
  };
};

export async function POST(request: Request) {
  try {
    const { consentId } = (await request.json()) as { consentId?: string };
    await updateCheckoutPayment(consentId, {
      provider: "wise",
      status: "awaiting_payment",
      reference: String(consentId || ""),
    });

    let emailSent = false;
    try {
      const consent = (await requireCheckoutConsent(consentId, false)) as unknown as StoredWiseOrder;
      const order = consent.checkout_orders;
      const customer = order.customer_snapshot;
      const snapshot = order.order_snapshot;
      await sendOrderEmail({
        email: order.customer_email,
        phone: customer.phone,
        name: customer.name,
        address: customer.address,
        city: customer.city,
        region: customer.region,
        country: customer.country,
        postalCode: customer.postalCode,
        items: snapshot.items,
        cartTotal: Number(consent.order_total),
        couponCode: snapshot.couponCode,
        discount: snapshot.discount,
        deliveryFee: snapshot.deliveryFee,
        paymentId: String(consentId),
        paymentMethod: "wise",
        policyVersion: consent.policy_version,
        referralCode: snapshot.referralCode ?? undefined,
      });
      emailSent = true;
    } catch (emailError) {
      console.error("Wise order reservation email could not be sent:", emailError);
    }

    return NextResponse.json({ success: true, emailSent });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to reserve your order." },
      { status: 400 },
    );
  }
}
