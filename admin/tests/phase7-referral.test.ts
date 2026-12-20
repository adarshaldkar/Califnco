import { describe, expect, it } from "vitest";
import {
  buildDeterministicReferralCode,
  normalizeReferralCode,
  validateReferralClaimEligibility,
} from "../src/server/domain/referral";
import { claimReferralSchema } from "../src/server/schemas/referral.schema";

describe("Phase 7 Referral Attribution", () => {
  it("builds deterministic non-PII referral codes and normalizes input", () => {
    const code1 = buildDeterministicReferralCode("uid_alice_123");
    const code2 = buildDeterministicReferralCode("uid_alice_123");
    const other = buildDeterministicReferralCode("uid_bob_456");

    expect(code1).toMatch(/^AQUA-[A-Z0-9]{6}$/);
    expect(code1).toBe(code2);
    expect(code1).not.toBe(other);
    expect(normalizeReferralCode("  aqua-ab12cd  ")).toBe("AQUA-AB12CD");
  });

  it("validates claim schema and prevents self-referral or duplicate claims", () => {
    expect(claimReferralSchema.safeParse({ code: "aqua-1a2b3c" }).success).toBe(true);
    expect(claimReferralSchema.safeParse({ code: "INVALID" }).success).toBe(false);

    const selfRef = validateReferralClaimEligibility({
      claimerUid: "uid_1",
      ownerUid: "uid_1",
      alreadyClaimedCode: null,
    });
    expect(selfRef.ok).toBe(false);
    if (!selfRef.ok) {
      expect(selfRef.code).toBe("SELF_REFERRAL_FORBIDDEN");
    }

    const dupRef = validateReferralClaimEligibility({
      claimerUid: "uid_2",
      ownerUid: "uid_1",
      alreadyClaimedCode: "AQUA-999999",
    });
    expect(dupRef.ok).toBe(false);
    if (!dupRef.ok) {
      expect(dupRef.code).toBe("REFERRAL_ALREADY_CLAIMED");
    }

    const okRef = validateReferralClaimEligibility({
      claimerUid: "uid_2",
      ownerUid: "uid_1",
      alreadyClaimedCode: null,
    });
    expect(okRef.ok).toBe(true);
  });
});
