export function isAllowedRecipient(
  recipient: string,
  allowlistEnv: string | undefined
): boolean {
  const normalized = recipient.trim().toLowerCase();
  if (!normalized) return false;
  if (!allowlistEnv || allowlistEnv.trim() === "") {
    return true;
  }
  const allowed = allowlistEnv
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allowed.length === 0 || allowed.includes(normalized);
}

export interface ProviderDispatchResult {
  outcome: "SENT" | "FAILED" | "UNKNOWN";
  providerMessageId?: string;
  errorCode?: string;
}

export async function sendOrderEmailViaEmailJs(params: {
  toEmail: string;
  toName: string;
  orderId: string;
  statusLabel: string;
  totalInrLabel: string;
}): Promise<ProviderDispatchResult> {
  if (!isAllowedRecipient(params.toEmail, process.env.ALLOWED_TEST_EMAIL_RECIPIENTS)) {
    return { outcome: "FAILED", errorCode: "RECIPIENT_NOT_ALLOWLISTED" };
  }

  const serviceId = process.env.EMAILJS_SERVICE_ID?.trim();
  const templateId = process.env.EMAILJS_TEMPLATE_ID?.trim();
  const publicKey = process.env.EMAILJS_PUBLIC_KEY?.trim();
  const privateKey = process.env.EMAILJS_PRIVATE_KEY?.trim();

  if (!serviceId || !templateId || !publicKey) {
    return { outcome: "FAILED", errorCode: "EMAILJS_NOT_CONFIGURED" };
  }

  try {
    const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        ...(privateKey ? { accessToken: privateKey } : {}),
        template_params: {
          to_email: params.toEmail,
          to_name: params.toName,
          order_id: params.orderId,
          order_status: params.statusLabel,
          total_amount: params.totalInrLabel,
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (res.ok) {
      return { outcome: "SENT", providerMessageId: `emailjs:${params.orderId}` };
    }
    if (res.status >= 500 || res.status === 429) {
      return { outcome: "FAILED", errorCode: `EMAILJS_HTTP_${res.status}` };
    }
    return { outcome: "FAILED", errorCode: `EMAILJS_REJECTED_${res.status}` };
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return { outcome: "UNKNOWN", errorCode: "EMAILJS_TIMEOUT" };
    }
    return { outcome: "FAILED", errorCode: "EMAILJS_NETWORK_ERROR" };
  }
}
