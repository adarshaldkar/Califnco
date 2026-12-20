import { describe, expect, it } from "vitest";
import { canTransitionServiceState } from "../src/server/domain/order-state";
import {
  adminServiceStatusSchema,
  createServiceBookingSchema,
  dealerApplySchema,
  dealerDecisionSchema,
  updateProfileSchema,
} from "../src/server/schemas/phase3.schema";

describe("Phase 3 Schemas & State Machine", () => {
  it("validates allowlisted profile updates and rejects invalid phone", () => {
    expect(
      updateProfileSchema.safeParse({ name: "Arun Kumar", phone: "+919876543210" })
        .success
    ).toBe(true);

    expect(
      updateProfileSchema.safeParse({ name: "A", phone: "123" }).success
    ).toBe(false);
  });

  it("validates dealer apply & decision schemas", () => {
    expect(
      dealerApplySchema.safeParse({ businessName: "Aqua Distributors" }).success
    ).toBe(true);
    expect(
      dealerDecisionSchema.safeParse({ decision: "APPROVED" }).success
    ).toBe(true);
    expect(
      dealerDecisionSchema.safeParse({ decision: "INVALID" }).success
    ).toBe(false);
  });

  it("validates service booking and admin state transitions", () => {
    expect(
      createServiceBookingSchema.safeParse({
        serviceType: "RO Filter Replacement",
        productName: "AquaPure Pro 12L",
        preferredDate: "2026-12-25",
        preferredSlot: "10:00 AM - 1:00 PM",
        issueNotes: "Routine filter replacement needed",
        address: {
          label: "Home",
          recipient: "Arun",
          phone: "+919876543210",
          line1: "14 Anna Salai",
          city: "Chennai",
          state: "Tamil Nadu",
          pin: "600015",
          latitude: 13.0213,
          longitude: 80.2231,
        },
      }).success
    ).toBe(true);

    expect(
      adminServiceStatusSchema.safeParse({
        state: "CONFIRMED",
        customerNote: "Tech assigned",
        adminPrivateNote: "Internal dispatch priority 1",
      }).success
    ).toBe(true);

    expect(canTransitionServiceState("REQUESTED", "CONFIRMED")).toBe(true);
    expect(canTransitionServiceState("COMPLETED", "REQUESTED")).toBe(false);
  });
});
