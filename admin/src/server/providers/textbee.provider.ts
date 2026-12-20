import {
  isAllowedRecipient,
  type ProviderDispatchResult,
} from "./emailjs.provider";

export async function sendSmsViaTextBee(params: {
  toPhone: string;
  message: string;
}): Promise<ProviderDispatchResult> {
  if (!isAllowedRecipient(params.toPhone, process.env.ALLOWED_TEST_SMS_RECIPIENTS)) {
    return { outcome: "FAILED", errorCode: "SMS_RECIPIENT_NOT_ALLOWLISTED" };
  }

  const apiKey = process.env.TEXTBEE_API_KEY?.trim();
  const deviceId = process.env.TEXTBEE_DEVICE_ID?.trim();
  if (!apiKey || !deviceId) {
    return { outcome: "FAILED", errorCode: "TEXTBEE_NOT_CONFIGURED" };
  }

  try {
    const res = await fetch(
      `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(deviceId)}/send-sms`,
      {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipients: [params.toPhone],
          message: params.message.slice(0, 160),
        }),
        signal: AbortSignal.timeout(10_000),
      }
    );

    if (res.ok) {
      const json = (await res.json().catch(() => ({}))) as {
        data?: { smsBatchId?: string };
      };
      return {
        outcome: "SENT",
        providerMessageId: json.data?.smsBatchId ?? `textbee:${Date.now()}`,
      };
    }

    if (res.status >= 500 || res.status === 429) {
      return { outcome: "FAILED", errorCode: `TEXTBEE_HTTP_${res.status}` };
    }
    return { outcome: "FAILED", errorCode: `TEXTBEE_REJECTED_${res.status}` };
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      return { outcome: "UNKNOWN", errorCode: "TEXTBEE_TIMEOUT" };
    }
    return { outcome: "FAILED", errorCode: "TEXTBEE_NETWORK_ERROR" };
  }
}
