import { createHmac, timingSafeEqual } from "node:crypto";

export interface RazorpayOrderResult {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPaymentResult {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string; // "created" | "authorized" | "captured" | "refunded" | "failed"
  captured: boolean;
  method?: string;
}

function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay server credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are missing.");
  }
  if (!keyId.startsWith("rzp_test_")) {
    throw new Error("Only Razorpay Test Mode keys (rzp_test_*) are permitted in this assignment.");
  }
  return { keyId, keySecret };
}

function constantTimeHexEqual(expectedHex: string, providedHex: string): boolean {
  const normalizedProvided = providedHex.trim().toLowerCase();
  if (
    !/^[0-9a-f]+$/.test(normalizedProvided) ||
    expectedHex.length !== normalizedProvided.length
  ) {
    return false;
  }
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(normalizedProvided, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Verifies standard Razorpay checkout signature against the SERVER-STORED provider order ID.
 */
export function verifyRazorpayCheckoutSignature(params: {
  storedProviderOrderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const keySecret = params.secret ?? getRazorpayCredentials().keySecret;
  const payload = `${params.storedProviderOrderId}|${params.paymentId}`;
  const expected = createHmac("sha256", keySecret).update(payload).digest("hex");
  return constantTimeHexEqual(expected, params.signature);
}

/**
 * Verifies Razorpay webhook signature using exact raw request body bytes.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string | Buffer;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) {
    throw new Error("RAZORPAY_WEBHOOK_SECRET is not configured.");
  }
  const expected = createHmac("sha256", secret).update(params.rawBody).digest("hex");
  return constantTimeHexEqual(expected, params.signature);
}

function basicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

export async function createRazorpayTestOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResult> {
  const { keyId, keySecret } = getRazorpayCredentials();
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(keyId, keySecret),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receipt.slice(0, 40),
      payment_capture: 1,
      notes: params.notes ?? {},
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Razorpay order creation failed (${res.status}): ${text.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayOrderResult;
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPaymentResult> {
  const { keyId, keySecret } = getRazorpayCredentials();
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: "GET",
      headers: {
        Authorization: basicAuthHeader(keyId, keySecret),
      },
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Razorpay payment lookup failed (${res.status}): ${text.slice(0, 200)}`);
  }

  return (await res.json()) as RazorpayPaymentResult;
}

export async function fetchRazorpayOrderPayments(
  providerOrderId: string
): Promise<RazorpayPaymentResult[]> {
  const { keyId, keySecret } = getRazorpayCredentials();
  const res = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(providerOrderId)}/payments`,
    {
      method: "GET",
      headers: {
        Authorization: basicAuthHeader(keyId, keySecret),
      },
      signal: AbortSignal.timeout(10_000),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Razorpay order payments lookup failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const json = (await res.json()) as { items?: RazorpayPaymentResult[] };
  return Array.isArray(json.items) ? json.items : [];
}
