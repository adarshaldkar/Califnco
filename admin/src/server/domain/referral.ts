import { createHash } from "node:crypto";

export function normalizeReferralCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function buildDeterministicReferralCode(uid: string): string {
  const digest = createHash("sha256").update(uid).digest("hex").slice(0, 6).toUpperCase();
  return `AQUA-${digest}`;
}

export function validateReferralClaimEligibility(params: {
  claimerUid: string;
  ownerUid: string;
  alreadyClaimedCode?: string | null;
}): { ok: true } | { ok: false; statusCode: number; code: string; message: string } {
  if (params.ownerUid === params.claimerUid) {
    return {
      ok: false,
      statusCode: 400,
      code: "SELF_REFERRAL_FORBIDDEN",
      message: "You cannot apply your own referral code.",
    };
  }
  if (params.alreadyClaimedCode) {
    return {
      ok: false,
      statusCode: 409,
      code: "REFERRAL_ALREADY_CLAIMED",
      message: "A referral code has already been attributed to your account.",
    };
  }
  return { ok: true };
}
