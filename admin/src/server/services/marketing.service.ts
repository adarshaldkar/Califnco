import { randomUUID } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { ApiError } from "@/server/auth/verify-request";
import { sanitizePromptText } from "@/server/domain/marketing-validator";

export type MarketingRunState =
  | "CLAIMED"
  | "GENERATED"
  | "HOSTED"
  | "CONTAINER_CREATED"
  | "PUBLISHING"
  | "PUBLISHED"
  | "FAILED"
  | "NEEDS_RECONCILIATION";

const MARKETING_TRANSITIONS: Record<MarketingRunState, readonly MarketingRunState[]> = {
  CLAIMED: ["GENERATED", "HOSTED", "FAILED"],
  GENERATED: ["HOSTED", "FAILED"],
  HOSTED: ["CONTAINER_CREATED", "PUBLISHING", "FAILED"],
  CONTAINER_CREATED: ["PUBLISHING", "FAILED"],
  PUBLISHING: ["PUBLISHED", "NEEDS_RECONCILIATION", "FAILED"],
  PUBLISHED: [],
  FAILED: ["GENERATED", "HOSTED", "CONTAINER_CREATED", "PUBLISHING", "PUBLISHED"],
  NEEDS_RECONCILIATION: ["PUBLISHED", "FAILED"],
};

export function canTransitionMarketingState(
  from: MarketingRunState,
  to: MarketingRunState
): boolean {
  return from === to || MARKETING_TRANSITIONS[from].includes(to);
}

/**
 * Returns today's IST date key in YYYY-MM-DD-IST format.
 */
export function getCurrentIstDateKey(now = new Date()): string {
  const ist = new Date(now.getTime() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}-IST`;
}

export async function claimDailyMarketingRun(params?: {
  allowReuseArtifacts?: boolean;
}) {
  const db = adminDb();
  const dateKey = getCurrentIstDateKey();
  const runRef = db.collection("marketingRuns").doc(dateKey);
  const leaseToken = randomUUID();
  const nowMs = Date.now();
  const leaseExpiresAt = Timestamp.fromMillis(nowMs + 5 * 60 * 1000);

  // Query eligible automation products outside txn, then lock deterministic choice inside txn
  const productsSnap = await db
    .collection("products")
    .where("active", "==", true)
    .where("automationEnabled", "==", true)
    .get();

  const eligible = productsSnap.docs
    .map((doc) => ({ id: doc.id, data: doc.data() }))
    .sort((a, b) => {
      const aTs = (a.data.lastPostedAt as Timestamp | undefined)?.toMillis() ?? 0;
      const bTs = (b.data.lastPostedAt as Timestamp | undefined)?.toMillis() ?? 0;
      if (aTs !== bTs) return aTs - bTs;
      return a.id.localeCompare(b.id);
    });

  return db.runTransaction(async (tx) => {
    const existingSnap = await tx.get(runRef);
    if (existingSnap.exists) {
      const run = existingSnap.data()!;
      const state = run.state as MarketingRunState;

      if (state === "PUBLISHED") {
        return {
          claimed: false,
          reason: "ALREADY_PUBLISHED",
          dateKey,
          state,
          sku: run.sku,
          imageUrl: run.imageUrl ?? null,
          caption: run.caption ?? null,
          hashtags: run.hashtags ?? [],
          mediaId: run.mediaId ?? null,
          permalink: run.permalink ?? null,
        };
      }

      if (state === "NEEDS_RECONCILIATION") {
        return {
          claimed: false,
          reason: "NEEDS_RECONCILIATION",
          dateKey,
          state,
          sku: run.sku,
          providerContainerId: run.providerContainerId ?? null,
        };
      }

      const activeLease = run.leaseExpiresAt as Timestamp | null | undefined;
      if (activeLease && activeLease.toMillis() > nowMs) {
        return {
          claimed: false,
          reason: "LEASE_ACTIVE",
          dateKey,
          state,
        };
      }

      // Resume existing run for today with a fresh lease token (reads before writes)
      const productSnap = await tx.get(db.collection("products").doc(String(run.sku)));
      const p = productSnap.data() ?? {};

      const nextAttempt = Number(run.attempts ?? 1) + 1;
      tx.update(runRef, {
        leaseToken,
        leaseExpiresAt,
        attempts: nextAttempt,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        claimed: true,
        resumed: true,
        dateKey,
        leaseToken,
        attempt: nextAttempt,
        state,
        product: {
          sku: String(run.sku),
          name: sanitizePromptText(String(p.name ?? run.sku), 120),
          category: sanitizePromptText(String(p.category ?? ""), 60),
          description: sanitizePromptText(String(p.description ?? ""), 400),
          imageVisualNotes: sanitizePromptText(String(p.imageVisualNotes ?? ""), 300),
          specifications: p.specifications ?? {},
        },
        artifacts: params?.allowReuseArtifacts === false
          ? {}
          : {
              caption: run.caption ?? null,
              hashtags: run.hashtags ?? null,
              imagePrompt: run.imagePrompt ?? null,
              altText: run.altText ?? null,
              imageUrl: run.imageUrl ?? null,
              providerContainerId: run.providerContainerId ?? null,
            },
      };
    }

    if (eligible.length === 0) {
      throw new ApiError(
        409,
        "NO_ELIGIBLE_PRODUCTS",
        "No active products with automationEnabled=true found."
      );
    }

    const chosen = eligible[0];
    const p = chosen.data;

    tx.set(runRef, {
      dateKey,
      sku: chosen.id,
      state: "CLAIMED" as MarketingRunState,
      leaseToken,
      leaseExpiresAt,
      attempts: 1,
      caption: null,
      hashtags: null,
      imagePrompt: null,
      altText: null,
      imageUrl: null,
      providerContainerId: null,
      mediaId: null,
      permalink: null,
      lastError: null,
      startedAt: FieldValue.serverTimestamp(),
      finishedAt: null,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      claimed: true,
      resumed: false,
      dateKey,
      leaseToken,
      attempt: 1,
      state: "CLAIMED" as MarketingRunState,
      product: {
        sku: chosen.id,
        name: sanitizePromptText(String(p.name ?? chosen.id), 120),
        category: sanitizePromptText(String(p.category ?? ""), 60),
        description: sanitizePromptText(String(p.description ?? ""), 400),
        imageVisualNotes: sanitizePromptText(String(p.imageVisualNotes ?? ""), 300),
        specifications: p.specifications ?? {},
      },
      artifacts: {},
    };
  });
}

export async function checkpointMarketingRun(params: {
  dateKey: string;
  leaseToken: string;
  nextState: MarketingRunState;
  caption?: string;
  hashtags?: string[];
  imagePrompt?: string;
  altText?: string;
  imageUrl?: string;
  providerContainerId?: string;
  mediaId?: string;
  permalink?: string;
  lastError?: string;
}) {
  const db = adminDb();
  const runRef = db.collection("marketingRuns").doc(params.dateKey);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(runRef);
    if (!snap.exists) {
      throw new ApiError(404, "RUN_NOT_FOUND", `Marketing run ${params.dateKey} not found.`);
    }

    const run = snap.data()!;
    const currentState = run.state as MarketingRunState;

    // Allow safe permalink enrichment on PUBLISHED only if leaseToken matches or permalink was null
    if (currentState === "PUBLISHED") {
      if (params.nextState === "PUBLISHED" && params.permalink && !run.permalink) {
        tx.update(runRef, {
          permalink: params.permalink,
          updatedAt: FieldValue.serverTimestamp(),
        });
        return { dateKey: params.dateKey, state: "PUBLISHED", permalinkUpdated: true };
      }
      throw new ApiError(
        409,
        "RUN_IMMUTABLE_PUBLISHED",
        "Published marketing run cannot be overwritten."
      );
    }

    if (run.leaseToken !== params.leaseToken) {
      throw new ApiError(
        409,
        "STALE_LEASE",
        "Marketing lease token is stale or superseded by a newer worker."
      );
    }

    if (!canTransitionMarketingState(currentState, params.nextState)) {
      throw new ApiError(
        409,
        "INVALID_MARKETING_TRANSITION",
        `Cannot transition marketing run from ${currentState} to ${params.nextState}.`
      );
    }

    const updateDoc: Record<string, unknown> = {
      state: params.nextState,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (params.caption !== undefined) updateDoc.caption = params.caption;
    if (params.hashtags !== undefined) updateDoc.hashtags = params.hashtags;
    if (params.imagePrompt !== undefined) updateDoc.imagePrompt = params.imagePrompt;
    if (params.altText !== undefined) updateDoc.altText = params.altText;
    if (params.imageUrl !== undefined) updateDoc.imageUrl = params.imageUrl;
    if (params.providerContainerId !== undefined) {
      updateDoc.providerContainerId = params.providerContainerId;
    }
    if (params.mediaId !== undefined) updateDoc.mediaId = params.mediaId;
    if (params.permalink !== undefined) updateDoc.permalink = params.permalink;
    if (params.lastError !== undefined) updateDoc.lastError = params.lastError;

    if (params.nextState === "PUBLISHED") {
      updateDoc.finishedAt = FieldValue.serverTimestamp();
      updateDoc.leaseToken = null;
      updateDoc.leaseExpiresAt = null;
      updateDoc.lastError = null;
      tx.update(db.collection("products").doc(String(run.sku)), {
        lastPostedAt: FieldValue.serverTimestamp(),
      });
    } else if (
      params.nextState === "FAILED" ||
      params.nextState === "NEEDS_RECONCILIATION"
    ) {
      updateDoc.leaseToken = null;
      updateDoc.leaseExpiresAt = null;
    }

    tx.update(runRef, updateDoc);

    return {
      dateKey: params.dateKey,
      state: params.nextState,
      sku: String(run.sku),
    };
  });
}
