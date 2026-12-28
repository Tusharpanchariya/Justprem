export const paypalApi = process.env.PAYPAL_ENVIRONMENT === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";

export async function paypalToken() {
  const clientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("PayPal is not configured. Add the PayPal client ID and client secret to the server environment.");
  }
  const response = await fetch(`${paypalApi}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("PayPal authentication failed. Check the PayPal environment and credentials.");
  const data = (await response.json()) as { access_token?: string };
  if (!data.access_token) throw new Error("PayPal did not return an access token.");
  return data.access_token;
}

/** One call to PayPal, with the answer as it came. */
export async function paypalRequest<T>(path: string, { method = "GET", body }: { method?: "GET" | "POST"; body?: unknown } = {}) {
  const response = await fetch(`${paypalApi}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await paypalToken()}`,
      "Content-Type": "application/json",
      ...(method === "POST" ? { "PayPal-Request-Id": crypto.randomUUID() } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: "no-store",
  });
  return { ok: response.ok, data: (await response.json().catch(() => ({}))) as T };
}
