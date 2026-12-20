import { adminDb, adminMessaging } from "@/server/config/firebase-admin";

export interface FcmSendResult {
  outcome: "SENT" | "FAILED" | "SKIPPED";
  providerMessageId?: string;
  errorCode?: string;
}

export interface StoredDeviceTarget {
  docRef: FirebaseFirestore.DocumentReference;
  targetType: "fid" | "token";
  targetValue: string;
}

export function partitionDeviceTargets(
  docs: ReadonlyArray<{
    id: string;
    ref: FirebaseFirestore.DocumentReference;
    data: () => Record<string, unknown>;
  }>
): {
  fids: StoredDeviceTarget[];
  legacyTokens: StoredDeviceTarget[];
} {
  const fids: StoredDeviceTarget[] = [];
  const legacyTokens: StoredDeviceTarget[] = [];

  for (const doc of docs) {
    const d = doc.data();
    const targetType = d.targetType === "token" ? "token" : "fid";
    const rawValue = (d.fid ?? d.targetValue ?? d.fcmToken) as unknown;
    if (typeof rawValue !== "string" || rawValue.trim().length < 11) {
      continue;
    }
    const entry: StoredDeviceTarget = {
      docRef: doc.ref,
      targetType,
      targetValue: rawValue.trim(),
    };
    if (targetType === "fid") {
      fids.push(entry);
    } else {
      legacyTokens.push(entry);
    }
  }

  return { fids, legacyTokens };
}

/**
 * Sends a generic push alert to all registered Firebase Installation IDs (FIDs)
 * or legacy tokens for a user, automatically pruning unregistered targets.
 */
export async function sendFcmToUser(params: {
  uid: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}): Promise<FcmSendResult> {
  const db = adminDb();
  const devicesSnap = await db
    .collection("users")
    .doc(params.uid)
    .collection("devices")
    .get();

  if (devicesSnap.empty) {
    return { outcome: "SKIPPED", errorCode: "NO_REGISTERED_DEVICES" };
  }

  const { fids, legacyTokens } = partitionDeviceTargets(devicesSnap.docs);
  if (fids.length === 0 && legacyTokens.length === 0) {
    return { outcome: "SKIPPED", errorCode: "NO_VALID_TARGETS" };
  }

  let successCount = 0;
  let firstMessageId: string | undefined;
  let firstErrorCode: string | undefined;
  const cleanupWrites: Promise<unknown>[] = [];

  const handleBatchResponse = (
    targets: StoredDeviceTarget[],
    responses: Array<{ success: boolean; messageId?: string; error?: { code?: string } }>
  ) => {
    responses.forEach((r, idx) => {
      if (r.success) {
        successCount++;
        firstMessageId ??= r.messageId;
        return;
      }
      const code = r.error?.code;
      firstErrorCode ??= code;
      if (
        code === "messaging/registration-token-not-registered" ||
        code === "messaging/invalid-registration-token" ||
        code === "messaging/invalid-argument"
      ) {
        const ref = targets[idx].docRef;
        cleanupWrites.push(ref.delete());
        cleanupWrites.push(db.collection("deviceTokens").doc(ref.id).delete());
      }
    });
  };

  try {
    if (fids.length > 0) {
      const fidResp = await adminMessaging().sendEachForMulticast({
        fids: fids.map((f) => f.targetValue),
        notification: {
          title: params.title,
          body: params.body,
        },
        data: params.data ?? {},
        android: {
          priority: "high",
        },
      });
      handleBatchResponse(fids, fidResp.responses);
    }

    if (legacyTokens.length > 0) {
      const tokResp = await adminMessaging().sendEachForMulticast({
        tokens: legacyTokens.map((t) => t.targetValue),
        notification: {
          title: params.title,
          body: params.body,
        },
        data: params.data ?? {},
        android: {
          priority: "high",
        },
      });
      handleBatchResponse(legacyTokens, tokResp.responses);
    }

    if (cleanupWrites.length > 0) {
      await Promise.allSettled(cleanupWrites);
    }

    if (successCount > 0) {
      return { outcome: "SENT", providerMessageId: firstMessageId };
    }
    return {
      outcome: "FAILED",
      errorCode: firstErrorCode ?? "FCM_SEND_FAILED",
    };
  } catch (err) {
    return {
      outcome: "FAILED",
      errorCode: err instanceof Error ? err.message.slice(0, 80) : "FCM_ERROR",
    };
  }
}
