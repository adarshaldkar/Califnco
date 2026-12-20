import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { formatPaiseToInr } from "@/server/domain/money";
import { sendOrderEmailViaEmailJs } from "@/server/providers/emailjs.provider";
import { sendFcmToUser } from "@/server/providers/fcm.provider";
import { sendSmsViaTextBee } from "@/server/providers/textbee.provider";

export const MAX_NOTIFICATION_ATTEMPTS = 5;

export function computeBackoffMs(attempts: number): number {
  const clamped = Math.max(1, Math.min(attempts, 6));
  return Math.min(30 * 60 * 1000, 15_000 * 2 ** (clamped - 1));
}

export function verifyInternalSecret(
  providedHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!providedHeader || !expectedSecret) return false;
  const token = providedHeader.startsWith("Bearer ")
    ? providedHeader.slice("Bearer ".length).trim()
    : providedHeader.trim();
  const a = Buffer.from(token);
  const b = Buffer.from(expectedSecret.trim());
  return a.length === b.length && a.length >= 16 && timingSafeEqual(a, b);
}

export function hashDeviceToken(fcmToken: string): string {
  return createHash("sha256").update(fcmToken.trim()).digest("hex").slice(0, 24);
}

/**
 * Globally binds an FCM token to the active UID, removing any stale UID association
 * if Customer and Dealer switch accounts on the same physical Android device.
 */
export async function registerUserDeviceToken(params: {
  uid: string;
  targetValue: string;
  targetType?: "fid" | "token";
  platform: string;
}) {
  const db = adminDb();
  const normalizedTarget = params.targetValue.trim();
  const resolvedType = params.targetType ?? "fid";
  const tokenHash = hashDeviceToken(normalizedTarget);
  const globalRef = db.collection("deviceTokens").doc(tokenHash);
  const userDeviceRef = db
    .collection("users")
    .doc(params.uid)
    .collection("devices")
    .doc(tokenHash);

  await db.runTransaction(async (tx) => {
    const existingGlobal = await tx.get(globalRef);
    if (existingGlobal.exists) {
      const prevUid = existingGlobal.data()?.uid as string | undefined;
      if (prevUid && prevUid !== params.uid) {
        tx.delete(
          db.collection("users").doc(prevUid).collection("devices").doc(tokenHash)
        );
      }
    }

    tx.set(globalRef, {
      uid: params.uid,
      targetType: resolvedType,
      platform: params.platform,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(userDeviceRef, {
      tokenHash,
      targetType: resolvedType,
      targetValue: normalizedTarget,
      ...(resolvedType === "fid" ? { fid: normalizedTarget } : { fcmToken: normalizedTarget }),
      platform: params.platform,
      lastSeenAt: FieldValue.serverTimestamp(),
    });
  });

  return { tokenHash, targetType: resolvedType };
}

export async function unregisterUserDeviceToken(params: {
  uid: string;
  targetValue: string;
}) {
  const db = adminDb();
  const tokenHash = hashDeviceToken(params.targetValue);
  const globalRef = db.collection("deviceTokens").doc(tokenHash);
  const userDeviceRef = db
    .collection("users")
    .doc(params.uid)
    .collection("devices")
    .doc(tokenHash);

  await db.runTransaction(async (tx) => {
    const globalSnap = await tx.get(globalRef);
    if (globalSnap.exists && globalSnap.data()?.uid === params.uid) {
      tx.delete(globalRef);
    }
    tx.delete(userDeviceRef);
  });

  return { tokenHash };
}

async function executeSingleJob(jobId: string): Promise<{
  jobId: string;
  status: string;
  errorCode?: string | null;
}> {
  const db = adminDb();
  const jobRef = db.collection("notificationJobs").doc(jobId);
  const leaseToken = randomUUID();
  const nowMs = Date.now();
  const leaseExpiry = Timestamp.fromMillis(nowMs + 45_000);

  // Atomically claim job with lease token
  const claimed = await db.runTransaction(async (tx) => {
    const snap = await tx.get(jobRef);
    if (!snap.exists) return null;
    const d = snap.data()!;
    if (d.status === "SENT" || d.status === "UNKNOWN") return null;

    const existingLeaseExpiry = d.leaseExpiresAt as Timestamp | null | undefined;
    if (
      d.status === "PROCESSING" &&
      existingLeaseExpiry &&
      existingLeaseExpiry.toMillis() > nowMs
    ) {
      return null;
    }

    const attempts = Number(d.attempts ?? 0);
    if (attempts >= MAX_NOTIFICATION_ATTEMPTS) return null;

    tx.update(jobRef, {
      status: "PROCESSING",
      leaseToken,
      leaseExpiresAt: leaseExpiry,
      attempts: attempts + 1,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      ...d,
      attempts: attempts + 1,
    };
  });

  if (!claimed) {
    return { jobId, status: "SKIPPED" };
  }

  const channel = String((claimed as Record<string, unknown>).channel ?? "");
  const buyerUid = String((claimed as Record<string, unknown>).buyerUid ?? "");
  const orderId = (claimed as Record<string, unknown>).orderId as string | null;
  const attempts = Number((claimed as Record<string, unknown>).attempts ?? 1);

  let result: { outcome: string; providerMessageId?: string; errorCode?: string };

  if (channel === "fcm") {
    const title =
      String((claimed as Record<string, unknown>).title ?? "") ||
      `AquaPure Order ${orderId ?? "Update"}`;
    const body =
      String((claimed as Record<string, unknown>).body ?? "") ||
      `Your AquaPure order ${orderId ?? ""} has been confirmed.`;
    result = await sendFcmToUser({
      uid: buyerUid,
      title,
      body,
      data: orderId ? { orderId } : {},
    });
  } else if (channel === "email" || channel === "sms") {
    if (!orderId) {
      result = { outcome: "FAILED", errorCode: "MISSING_ORDER_ID" };
    } else {
      const orderSnap = await db.collection("orders").doc(orderId).get();
      if (!orderSnap.exists) {
        result = { outcome: "FAILED", errorCode: "ORDER_NOT_FOUND" };
      } else {
        const order = orderSnap.data()!;
        if (channel === "email") {
          result = await sendOrderEmailViaEmailJs({
            toEmail: String(order.buyerEmail ?? ""),
            toName: String(order.buyerName ?? "Customer"),
            orderId,
            statusLabel: String(order.orderStatus ?? "PLACED"),
            totalInrLabel: formatPaiseToInr(Number(order.totalPaise ?? 0)),
          });
        } else {
          result = await sendSmsViaTextBee({
            toPhone: String(order.buyerPhone ?? ""),
            message: `AquaPure: Order ${orderId} confirmed (${formatPaiseToInr(Number(order.totalPaise ?? 0))}). Status: ${order.orderStatus}.`,
          });
        }
      }
    }
  } else {
    result = { outcome: "FAILED", errorCode: "UNKNOWN_CHANNEL" };
  }

  // Fencing check: only finalize job if our leaseToken still owns it
  await db.runTransaction(async (tx) => {
    const fresh = await tx.get(jobRef);
    if (!fresh.exists || fresh.data()?.leaseToken !== leaseToken) {
      return;
    }

    if (result.outcome === "SENT") {
      tx.update(jobRef, {
        status: "SENT",
        providerMessageId: result.providerMessageId ?? null,
        errorCode: null,
        leaseToken: null,
        leaseExpiresAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (result.outcome === "UNKNOWN") {
      // Do not blindly retry ambiguous external sends
      tx.update(jobRef, {
        status: "UNKNOWN",
        errorCode: result.errorCode ?? "AMBIGUOUS_SEND",
        leaseToken: null,
        leaseExpiresAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      const exhausted = attempts >= MAX_NOTIFICATION_ATTEMPTS;
      tx.update(jobRef, {
        status: "FAILED",
        errorCode: result.errorCode ?? "DISPATCH_FAILED",
        nextAttemptAt: exhausted
          ? null
          : Timestamp.fromMillis(Date.now() + computeBackoffMs(attempts)),
        leaseToken: null,
        leaseExpiresAt: null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });

  return {
    jobId,
    status: result.outcome,
    errorCode: result.errorCode ?? null,
  };
}

/**
 * Bounded post-commit dispatch right after checkout finalization.
 * Failures never roll back the finalized order.
 */
export async function dispatchOrderNotificationsImmediate(orderId: string) {
  const jobIds = [`${orderId}-fcm`, `${orderId}-email`, `${orderId}-sms`];
  const settled = await Promise.allSettled(jobIds.map((id) => executeSingleJob(id)));
  return settled.map((s, idx) =>
    s.status === "fulfilled"
      ? s.value
      : { jobId: jobIds[idx], status: "FAILED", errorCode: "EXCEPTION" }
  );
}

export async function drainDueNotificationJobs(limitCount = 15) {
  const db = adminDb();
  const now = Timestamp.now();
  const snap = await db
    .collection("notificationJobs")
    .where("status", "in", ["PENDING", "FAILED"])
    .where("nextAttemptAt", "<=", now)
    .orderBy("nextAttemptAt", "asc")
    .limit(Math.min(Math.max(limitCount, 1), 25))
    .get();

  const results = [];
  for (const doc of snap.docs) {
    results.push(await executeSingleJob(doc.id));
  }
  return results;
}
