import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { verifyRazorpayWebhookSignature } from "@/server/providers/razorpay.provider";
import { verifyAndFinalizeCheckout } from "@/server/services/checkout.service";
import { dispatchOrderNotificationsImmediate } from "@/server/services/notification.service";

/**
 * Signed raw-body Razorpay webhook for payment.captured events when mobile client drops off.
 */
export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    const eventId = req.headers.get("x-razorpay-event-id") ?? "";
    const rawBody = await req.text();

    if (!signature || !verifyRazorpayWebhookSignature({ rawBody, signature })) {
      return NextResponse.json(
        { ok: false, error: { code: "INVALID_WEBHOOK_SIGNATURE", message: "Invalid signature." } },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            notes?: { checkoutId?: string; buyerUid?: string };
          };
        };
      };
    };

    const db = adminDb();
    if (eventId) {
      const eventRef = db.collection("webhookEvents").doc(eventId);
      const existing = await eventRef.get();
      if (existing.exists) {
        return NextResponse.json({ ok: true, deduplicated: true });
      }
      await eventRef.set({
        eventId,
        event: payload.event ?? "unknown",
        receivedAt: FieldValue.serverTimestamp(),
      });
    }

    if (payload.event === "payment.captured") {
      const payment = payload.payload?.payment?.entity;
      const checkoutId = payment?.notes?.checkoutId;
      const buyerUid = payment?.notes?.buyerUid;
      if (payment?.id && payment?.order_id && checkoutId && buyerUid) {
        const userSnap = await db.collection("users").doc(buyerUid).get();
        const sessionSnap = await db.collection("checkoutSessions").doc(checkoutId).get();
        if (
          userSnap.exists &&
          sessionSnap.exists &&
          sessionSnap.data()?.status !== "FINALIZED"
        ) {
          const u = userSnap.data()!;
          const result = await verifyAndFinalizeCheckout({
            actor: {
              uid: buyerUid,
              email: String(u.email ?? ""),
              role: u.role,
              status: u.status,
              name: String(u.name ?? ""),
              phone: String(u.phone ?? ""),
            },
            input: {
              checkoutId,
              razorpayOrderId: payment.order_id,
              razorpayPaymentId: payment.id,
              razorpaySignature: "",
            },
            trustedWebhookVerified: true,
          }).catch(() => null);

          if (result && !result.alreadyFinalized && result.orderId) {
            await dispatchOrderNotificationsImmediate(result.orderId);
          }
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[WEBHOOK_ERROR]", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
