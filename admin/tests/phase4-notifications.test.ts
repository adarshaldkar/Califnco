import { describe, expect, it } from "vitest";
import { isAllowedRecipient } from "../src/server/providers/emailjs.provider";
import { partitionDeviceTargets } from "../src/server/providers/fcm.provider";
import {
  computeBackoffMs,
  hashDeviceToken,
  verifyInternalSecret,
} from "../src/server/services/notification.service";

describe("Phase 4 Notification Outbox, Allowlists & Security", () => {
  it("enforces test-recipient allowlists when configured", () => {
    expect(isAllowedRecipient("user@example.com", undefined)).toBe(true);
    expect(
      isAllowedRecipient("User@Example.com", "user@example.com,admin@example.com")
    ).toBe(true);
    expect(
      isAllowedRecipient("stranger@evil.com", "user@example.com,admin@example.com")
    ).toBe(false);
    expect(isAllowedRecipient("+919876543210", "+919876543210")).toBe(true);
    expect(isAllowedRecipient("+919999999999", "+919876543210")).toBe(false);
  });

  it("computes bounded exponential backoff in ms", () => {
    expect(computeBackoffMs(1)).toBe(15_000);
    expect(computeBackoffMs(2)).toBe(30_000);
    expect(computeBackoffMs(3)).toBe(60_000);
    expect(computeBackoffMs(20)).toBeLessThanOrEqual(30 * 60 * 1000);
  });

  it("hashes device tokens deterministically and verifies internal secret in constant time", () => {
    const h1 = hashDeviceToken("fcm_token_sample_1234567890");
    const h2 = hashDeviceToken("fcm_token_sample_1234567890");
    expect(h1).toBe(h2);
    expect(h1.length).toBe(24);

    const secret = "0123456789abcdef0123456789abcdef";
    expect(verifyInternalSecret(`Bearer ${secret}`, secret)).toBe(true);
    expect(verifyInternalSecret(`Bearer ${secret}x`, secret)).toBe(false);
    expect(verifyInternalSecret("Bearer short", "short")).toBe(false);
  });

  it("partitions Firebase Messaging 17.x FIDs separately from legacy FCM tokens", () => {
    const fakeRef = (id: string) =>
      ({ id } as unknown as FirebaseFirestore.DocumentReference);

    const partitioned = partitionDeviceTargets([
      {
        id: "dev_1",
        ref: fakeRef("dev_1"),
        data: () => ({
          targetType: "fid",
          fid: "cK9xSampleFid22Chars01",
        }),
      },
      {
        id: "dev_2",
        ref: fakeRef("dev_2"),
        data: () => ({
          targetType: "token",
          fcmToken: "legacy_fcm_token_longer_than_20_chars",
        }),
      },
      {
        id: "dev_bad",
        ref: fakeRef("dev_bad"),
        data: () => ({
          targetType: "fid",
          fid: "short",
        }),
      },
    ]);

    expect(partitioned.fids.length).toBe(1);
    expect(partitioned.fids[0]?.targetValue).toBe("cK9xSampleFid22Chars01");
    expect(partitioned.legacyTokens.length).toBe(1);
    expect(partitioned.legacyTokens[0]?.targetValue).toBe(
      "legacy_fcm_token_longer_than_20_chars"
    );
  });
});
