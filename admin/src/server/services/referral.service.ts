import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { ApiError } from "@/server/auth/verify-request";
import {
  buildDeterministicReferralCode,
  normalizeReferralCode,
  validateReferralClaimEligibility,
} from "@/server/domain/referral";

export async function ensureUserReferralCode(uid: string) {
  const db = adminDb();
  const userRef = db.collection("users").doc(uid);

  return db.runTransaction(async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists) {
      throw new ApiError(403, "PROFILE_NOT_INITIALIZED", "User profile not found.");
    }
    const user = userSnap.data()!;
    const existingCode = typeof user.referralCode === "string" && user.referralCode.trim()
      ? normalizeReferralCode(user.referralCode)
      : buildDeterministicReferralCode(uid);

    const referralRef = db.collection("referrals").doc(existingCode);
    const referralSnap = await tx.get(referralRef);

    if (!referralSnap.exists) {
      tx.set(referralRef, {
        code: existingCode,
        ownerUid: uid,
        claimCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    if (user.referralCode !== existingCode) {
      tx.update(userRef, {
        referralCode: existingCode,
        referralCount: typeof user.referralCount === "number" ? user.referralCount : 0,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return {
      referralCode: existingCode,
      referredByCode: (user.referredByCode as string | null) ?? null,
      referralCount:
        typeof user.referralCount === "number"
          ? user.referralCount
          : ((referralSnap.data()?.claimCount as number | undefined) ?? 0),
    };
  });
}

export async function claimReferralCode(params: {
  claimerUid: string;
  rawCode: string;
}) {
  const db = adminDb();
  const code = normalizeReferralCode(params.rawCode);
  const claimerRef = db.collection("users").doc(params.claimerUid);
  const claimRecordRef = db.collection("referralClaims").doc(params.claimerUid);
  const referralRef = db.collection("referrals").doc(code);

  return db.runTransaction(async (tx) => {
    const [claimerSnap, claimRecordSnap, referralSnap] = await Promise.all([
      tx.get(claimerRef),
      tx.get(claimRecordRef),
      tx.get(referralRef),
    ]);

    if (!claimerSnap.exists) {
      throw new ApiError(403, "PROFILE_NOT_INITIALIZED", "User profile not found.");
    }
    if (!referralSnap.exists) {
      throw new ApiError(404, "REFERRAL_NOT_FOUND", "Referral code does not exist.");
    }

    const claimer = claimerSnap.data()!;
    const referral = referralSnap.data()!;
    const ownerUid = String(referral.ownerUid ?? "");
    const ownerRef = db.collection("users").doc(ownerUid);
    const ownerSnap = await tx.get(ownerRef);

    const eligibility = validateReferralClaimEligibility({
      claimerUid: params.claimerUid,
      ownerUid,
      alreadyClaimedCode: claimRecordSnap.exists
        ? String(claimRecordSnap.data()?.code ?? "CLAIMED")
        : (claimer.referredByCode as string | null | undefined),
    });

    if (!eligibility.ok) {
      throw new ApiError(eligibility.statusCode, eligibility.code, eligibility.message);
    }

    tx.set(claimRecordRef, {
      claimerUid: params.claimerUid,
      referrerUid: ownerUid,
      code,
      claimedAt: FieldValue.serverTimestamp(),
    });

    tx.update(claimerRef, {
      referredByCode: code,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.update(referralRef, {
      claimCount: FieldValue.increment(1),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (ownerSnap.exists) {
      tx.update(ownerRef, {
        referralCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return {
      claimedCode: code,
      attributedToUid: ownerUid,
    };
  });
}
