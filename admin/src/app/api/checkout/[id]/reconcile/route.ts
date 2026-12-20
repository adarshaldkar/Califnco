import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { adminDb } from "@/server/config/firebase-admin";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { fetchRazorpayOrderPayments } from "@/server/providers/razorpay.provider";
import { verifyAndFinalizeCheckout } from "@/server/services/checkout.service";
import { dispatchOrderNotificationsImmediate } from "@/server/services/notification.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const { id } = await context.params;
    const snap = await adminDb().collection("checkoutSessions").doc(id).get();

    if (!snap.exists) {
      throw new ApiError(404, "CHECKOUT_NOT_FOUND", "Checkout session not found.");
    }
    const session = snap.data()!;
    if (session.buyerUid !== actor.uid && actor.role !== "admin") {
      throw new ApiError(403, "FORBIDDEN", "Not allowed to reconcile this checkout.");
    }

    if (session.status === "FINALIZED" && session.orderId) {
      return NextResponse.json({
        ok: true,
        reconciled: true,
        orderId: session.orderId,
        status: "FINALIZED",
      });
    }

    const providerOrderId = session.providerOrderId as string | null;
    if (!providerOrderId) {
      return NextResponse.json({
        ok: true,
        reconciled: false,
        status: session.status,
      });
    }

    const payments = await fetchRazorpayOrderPayments(providerOrderId);
    const captured = payments.find((p) => p.status === "captured" && p.captured);
    if (!captured) {
      return NextResponse.json({
        ok: true,
        reconciled: false,
        status: session.status,
      });
    }

    const ownerSnap = await adminDb()
      .collection("users")
      .doc(String(session.buyerUid))
      .get();
    const owner = ownerSnap.data() ?? {};

    const result = await verifyAndFinalizeCheckout({
      actor: {
        uid: String(session.buyerUid),
        email: String(owner.email ?? ""),
        role: owner.role ?? "customer",
        status: owner.status ?? "active",
        name: String(owner.name ?? ""),
        phone: String(owner.phone ?? ""),
      },
      input: {
        checkoutId: id,
        razorpayOrderId: providerOrderId,
        razorpayPaymentId: captured.id,
        razorpaySignature: "",
      },
      trustedWebhookVerified: true,
    });

    if (!result.alreadyFinalized && result.orderId) {
      await dispatchOrderNotificationsImmediate(result.orderId);
    }

    return NextResponse.json({
      ok: true,
      reconciled: true,
      orderId: result.orderId,
      status: "FINALIZED",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
