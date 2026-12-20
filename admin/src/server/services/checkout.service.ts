import { randomUUID } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { ApiError, type AuthenticatedActor } from "@/server/auth/verify-request";
import { canonicalCheckoutFingerprint } from "@/server/domain/money";
import {
  computeAuthoritativeQuote,
  mergeDuplicateCartItems,
  PricingValidationError,
  type CatalogProductRecord,
  type QuotedLineItem,
  type WholesalePriceRecord,
} from "@/server/domain/pricing";
import {
  createRazorpayTestOrder,
  fetchRazorpayPayment,
  verifyRazorpayCheckoutSignature,
} from "@/server/providers/razorpay.provider";
import type {
  CreateCheckoutInput,
  VerifyCheckoutInput,
} from "@/server/schemas/checkout.schema";

function formatOrderId(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  const suffix = randomUUID().slice(0, 6).toUpperCase();
  return `AQP-${y}${m}${d}-${suffix}`;
}

export async function createCheckoutSession(params: {
  actor: AuthenticatedActor;
  input: CreateCheckoutInput;
}) {
  const db = adminDb();
  const { actor, input } = params;

  let normalizedItems: Array<{ sku: string; qty: number }>;
  try {
    normalizedItems = mergeDuplicateCartItems(input.items);
  } catch (err) {
    if (err instanceof PricingValidationError) {
      throw new ApiError(err.statusCode, err.code, err.message);
    }
    throw err;
  }

  const fingerprint = canonicalCheckoutFingerprint({
    buyerUid: actor.uid,
    buyerRole: actor.role,
    items: normalizedItems,
    address: input.address,
  });

  const claimId = `${actor.uid}_${input.idempotencyKey}`;
  const claimRef = db.collection("idempotencyClaims").doc(claimId);

  // Fetch products and (if approved dealer) wholesale prices
  const productRefs = normalizedItems.map((item) =>
    db.collection("products").doc(item.sku)
  );
  const productSnaps = await db.getAll(...productRefs);
  const productsBySku = new Map<string, CatalogProductRecord>();
  for (const snap of productSnaps) {
    if (snap.exists) {
      const d = snap.data()!;
      productsBySku.set(snap.id, {
        sku: snap.id,
        name: String(d.name ?? ""),
        category: String(d.category ?? ""),
        imageUrl: String(d.imageUrl ?? ""),
        retailPricePaise: Number(d.retailPricePaise ?? 0),
        availableStock: Number(d.availableStock ?? 0),
        active: Boolean(d.active),
      });
    }
  }

  const wholesaleBySku = new Map<string, WholesalePriceRecord>();
  if (actor.role === "dealer" && actor.status === "active") {
    const wholesaleRefs = normalizedItems.map((item) =>
      db.collection("wholesalePrices").doc(item.sku)
    );
    const wholesaleSnaps = await db.getAll(...wholesaleRefs);
    for (const snap of wholesaleSnaps) {
      if (snap.exists) {
        const d = snap.data()!;
        wholesaleBySku.set(snap.id, {
          sku: snap.id,
          wholesalePricePaise: Number(d.wholesalePricePaise ?? 0),
          minOrderQty: Number(d.minOrderQty ?? 5),
        });
      }
    }
  }

  let quote: ReturnType<typeof computeAuthoritativeQuote>;
  try {
    quote = computeAuthoritativeQuote({
      buyerRole: actor.role,
      buyerStatus: actor.status,
      requestedItems: normalizedItems,
      productsBySku,
      wholesaleBySku,
    });
  } catch (err) {
    if (err instanceof PricingValidationError) {
      throw new ApiError(err.statusCode, err.code, err.message);
    }
    throw err;
  }

  const newCheckoutId = `chk_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const newCheckoutRef = db.collection("checkoutSessions").doc(newCheckoutId);

  const claimOutcome = await db.runTransaction(async (tx) => {
    const claimSnap = await tx.get(claimRef);
    if (claimSnap.exists) {
      const existingClaim = claimSnap.data()!;
      if (existingClaim.fingerprint !== fingerprint) {
        throw new ApiError(
          409,
          "IDEMPOTENCY_CONFLICT",
          "Idempotency key already used with a different cart or delivery address."
        );
      }
      const existingSessionSnap = await tx.get(
        db.collection("checkoutSessions").doc(String(existingClaim.checkoutId))
      );
      if (existingSessionSnap.exists) {
        return {
          reused: true as const,
          checkoutId: existingSessionSnap.id,
          session: existingSessionSnap.data()!,
        };
      }
    }

    const expiresAt = Timestamp.fromMillis(Date.now() + 30 * 60 * 1000);
    tx.set(claimRef, {
      uid: actor.uid,
      operation: "checkout_create",
      fingerprint,
      checkoutId: newCheckoutId,
      createdAt: FieldValue.serverTimestamp(),
    });

    const sessionDoc = {
      checkoutId: newCheckoutId,
      buyerUid: actor.uid,
      buyerRole: quote.buyerTier,
      buyerName: actor.name,
      buyerEmail: actor.email,
      buyerPhone: actor.phone,
      itemsSnapshot: quote.itemsSnapshot,
      addressSnapshot: input.address,
      totalPaise: quote.totalPaise,
      currency: "INR",
      providerOrderId: null,
      status: "CREATING",
      orderId: null,
      idempotencyKey: input.idempotencyKey,
      expiresAt,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    tx.set(newCheckoutRef, sessionDoc);

    return {
      reused: false as const,
      checkoutId: newCheckoutId,
      session: sessionDoc,
    };
  });

  if (claimOutcome.reused) {
    const existing = claimOutcome.session;
    if (existing.status === "CREATING") {
      throw new ApiError(
        409,
        "CHECKOUT_IN_PROGRESS",
        "Checkout order creation is currently in progress. Please retry shortly."
      );
    }
    return {
      checkoutId: claimOutcome.checkoutId,
      status: existing.status,
      providerOrderId: existing.providerOrderId ?? null,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
      amountPaise: Number(existing.totalPaise),
      currency: "INR",
      orderId: existing.orderId ?? null,
    };
  }

  // Call Razorpay outside Firestore transaction
  try {
    const rzOrder = await createRazorpayTestOrder({
      amountPaise: quote.totalPaise,
      receipt: newCheckoutId,
      notes: {
        checkoutId: newCheckoutId,
        buyerUid: actor.uid,
        buyerRole: quote.buyerTier,
      },
    });

    await newCheckoutRef.update({
      providerOrderId: rzOrder.id,
      status: "PENDING",
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      checkoutId: newCheckoutId,
      status: "PENDING",
      providerOrderId: rzOrder.id,
      razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
      amountPaise: quote.totalPaise,
      currency: "INR",
      orderId: null,
    };
  } catch (err) {
    await newCheckoutRef.update({
      status: "CREATE_NEEDS_RECONCILIATION",
      lastError: err instanceof Error ? err.message.slice(0, 200) : "Unknown error",
      updatedAt: FieldValue.serverTimestamp(),
    });
    throw new ApiError(
      502,
      "PAYMENT_GATEWAY_UNAVAILABLE",
      "Unable to initialize Razorpay test order right now."
    );
  }
}

export async function verifyAndFinalizeCheckout(params: {
  actor: AuthenticatedActor;
  input: VerifyCheckoutInput;
  trustedWebhookVerified?: boolean;
}) {
  const db = adminDb();
  const { actor, input } = params;
  const sessionRef = db.collection("checkoutSessions").doc(input.checkoutId);
  const initialSnap = await sessionRef.get();

  if (!initialSnap.exists) {
    throw new ApiError(404, "CHECKOUT_NOT_FOUND", "Checkout session not found.");
  }

  const session = initialSnap.data()!;
  if (session.buyerUid !== actor.uid) {
    throw new ApiError(403, "FORBIDDEN_SESSION", "Checkout session belongs to another user.");
  }

  if (session.status === "FINALIZED" && session.orderId) {
    const existingOrder = await db
      .collection("orders")
      .doc(String(session.orderId))
      .get();
    return {
      alreadyFinalized: true,
      orderId: String(session.orderId),
      orderStatus: existingOrder.data()?.orderStatus ?? "PLACED",
      paymentStatus: existingOrder.data()?.paymentStatus ?? "VERIFIED_CAPTURED",
    };
  }

  const storedProviderOrderId = session.providerOrderId as string | null;
  if (!storedProviderOrderId) {
    throw new ApiError(
      409,
      "NO_PROVIDER_ORDER",
      "Checkout session has no associated Razorpay order."
    );
  }

  if (input.razorpayOrderId !== storedProviderOrderId) {
    throw new ApiError(
      400,
      "ORDER_ID_MISMATCH",
      "Submitted Razorpay order ID does not match stored checkout session."
    );
  }

  if (!params.trustedWebhookVerified) {
    const sigValid = verifyRazorpayCheckoutSignature({
      storedProviderOrderId,
      paymentId: input.razorpayPaymentId,
      signature: input.razorpaySignature,
    });
    if (!sigValid) {
      throw new ApiError(400, "INVALID_PAYMENT_SIGNATURE", "Payment signature verification failed.");
    }
  }

  // Live provider check outside transaction
  const rzPayment = await fetchRazorpayPayment(input.razorpayPaymentId);
  if (rzPayment.order_id !== storedProviderOrderId) {
    throw new ApiError(
      400,
      "PROVIDER_ORDER_MISMATCH",
      "Razorpay payment does not belong to this checkout order."
    );
  }
  if (rzPayment.amount !== Number(session.totalPaise) || rzPayment.currency !== "INR") {
    throw new ApiError(
      400,
      "AMOUNT_OR_CURRENCY_MISMATCH",
      "Captured amount or currency does not match checkout total."
    );
  }
  if (rzPayment.status === "authorized" && !rzPayment.captured) {
    return {
      alreadyFinalized: false,
      pendingCapture: true,
      orderId: null,
      paymentStatus: "AUTHORIZED",
    };
  }
  if (rzPayment.status !== "captured" || !rzPayment.captured) {
    throw new ApiError(
      400,
      "PAYMENT_NOT_CAPTURED",
      `Payment is in status '${rzPayment.status}', expected 'captured'.`
    );
  }

  const claimRef = db.collection("paymentClaims").doc(input.razorpayPaymentId);
  const candidateOrderId = formatOrderId();
  const orderRef = db.collection("orders").doc(candidateOrderId);

  const txResult = await db.runTransaction(async (tx) => {
    const freshSessionSnap = await tx.get(sessionRef);
    const freshSession = freshSessionSnap.data()!;
    if (freshSession.status === "FINALIZED" && freshSession.orderId) {
      return {
        alreadyFinalized: true,
        orderId: String(freshSession.orderId),
        paymentStatus: "VERIFIED_CAPTURED",
        orderStatus: "PLACED",
      };
    }

    const claimSnap = await tx.get(claimRef);
    if (claimSnap.exists) {
      const claimData = claimSnap.data()!;
      if (claimData.checkoutId !== input.checkoutId) {
        throw new ApiError(
          409,
          "PAYMENT_ALREADY_CLAIMED",
          "This provider payment ID has already been claimed by another checkout."
        );
      }
      return {
        alreadyFinalized: true,
        orderId: String(claimData.orderId),
        paymentStatus: "VERIFIED_CAPTURED",
        orderStatus: "PLACED",
      };
    }

    const itemsSnapshot = (freshSession.itemsSnapshot ?? []) as QuotedLineItem[];
    const productRefs = itemsSnapshot.map((item) =>
      db.collection("products").doc(item.sku)
    );
    const productSnaps = await tx.getAll(...productRefs);

    let stockConflictReason: string | null = null;
    for (let i = 0; i < itemsSnapshot.length; i++) {
      const item = itemsSnapshot[i];
      const snap = productSnaps[i];
      if (!snap.exists || !snap.data()?.active) {
        stockConflictReason = `Product ${item.sku} became inactive before capture finalization.`;
        break;
      }
      const stock = Number(snap.data()?.availableStock ?? 0);
      if (stock < item.qty) {
        stockConflictReason = `Insufficient stock for ${item.sku} (needed ${item.qty}, available ${stock}).`;
        break;
      }
    }

    if (!stockConflictReason) {
      for (let i = 0; i < itemsSnapshot.length; i++) {
        const item = itemsSnapshot[i];
        const snap = productSnaps[i];
        const currentStock = Number(snap.data()!.availableStock);
        tx.update(snap.ref, {
          availableStock: currentStock - item.qty,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    const finalPaymentStatus = stockConflictReason ? "REQUIRES_REVIEW" : "VERIFIED_CAPTURED";
    const finalSessionStatus = stockConflictReason ? "REQUIRES_REVIEW" : "FINALIZED";

    tx.set(claimRef, {
      providerPaymentId: input.razorpayPaymentId,
      providerOrderId: storedProviderOrderId,
      checkoutId: input.checkoutId,
      orderId: candidateOrderId,
      buyerUid: actor.uid,
      createdAt: FieldValue.serverTimestamp(),
    });

    tx.set(orderRef, {
      orderId: candidateOrderId,
      checkoutId: input.checkoutId,
      buyerUid: actor.uid,
      buyerRole: freshSession.buyerRole,
      buyerName: freshSession.buyerName ?? actor.name,
      buyerEmail: freshSession.buyerEmail ?? actor.email,
      buyerPhone: freshSession.buyerPhone ?? actor.phone,
      itemSnapshots: itemsSnapshot,
      totalPaise: Number(freshSession.totalPaise),
      currency: "INR",
      addressSnapshot: freshSession.addressSnapshot,
      orderStatus: "PLACED",
      paymentStatus: finalPaymentStatus,
      stockReviewReason: stockConflictReason,
      providerOrderId: storedProviderOrderId,
      providerPaymentId: input.razorpayPaymentId,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.update(sessionRef, {
      status: finalSessionStatus,
      orderId: candidateOrderId,
      providerPaymentId: input.razorpayPaymentId,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const channels = ["fcm", "email", "sms"] as const;
    for (const channel of channels) {
      const jobId = `${candidateOrderId}-${channel}`;
      tx.set(db.collection("notificationJobs").doc(jobId), {
        jobId,
        orderId: candidateOrderId,
        buyerUid: actor.uid,
        channel,
        status: "PENDING",
        attempts: 0,
        nextAttemptAt: FieldValue.serverTimestamp(),
        leaseToken: null,
        leaseExpiresAt: null,
        providerMessageId: null,
        errorCode: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return {
      alreadyFinalized: false,
      orderId: candidateOrderId,
      paymentStatus: finalPaymentStatus,
      orderStatus: "PLACED",
      requiresReview: Boolean(stockConflictReason),
    };
  });

  return txResult;
}

export async function getCheckoutStatusForOwner(params: {
  actor: AuthenticatedActor;
  checkoutId: string;
}) {
  const snap = await adminDb()
    .collection("checkoutSessions")
    .doc(params.checkoutId)
    .get();

  if (!snap.exists) {
    throw new ApiError(404, "CHECKOUT_NOT_FOUND", "Checkout session not found.");
  }
  const data = snap.data()!;
  if (data.buyerUid !== params.actor.uid && params.actor.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Not allowed to access this checkout session.");
  }

  return {
    checkoutId: snap.id,
    status: data.status,
    orderId: data.orderId ?? null,
    providerOrderId: data.providerOrderId ?? null,
    totalPaise: Number(data.totalPaise ?? 0),
    currency: data.currency ?? "INR",
  };
}
