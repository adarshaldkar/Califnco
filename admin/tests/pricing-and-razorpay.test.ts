import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canonicalCheckoutFingerprint,
  formatPaiseToInr,
  safeLineTotalPaise,
} from "../src/server/domain/money";
import { canTransitionOrderStatus } from "../src/server/domain/order-state";
import {
  computeAuthoritativeQuote,
  mergeDuplicateCartItems,
  PricingValidationError,
  type CatalogProductRecord,
  type WholesalePriceRecord,
} from "../src/server/domain/pricing";
import {
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../src/server/providers/razorpay.provider";

const SAMPLE_PRODUCTS = new Map<string, CatalogProductRecord>([
  [
    "AQP-PUR-001",
    {
      sku: "AQP-PUR-001",
      name: "AquaPure Pro 12L",
      category: "Water purifiers",
      imageUrl: "https://example.com/1.jpg",
      retailPricePaise: 1299900,
      availableStock: 10,
      active: true,
    },
  ],
  [
    "AQP-FLT-002",
    {
      sku: "AQP-FLT-002",
      name: "Sediment Filter",
      category: "Filters",
      imageUrl: "https://example.com/2.jpg",
      retailPricePaise: 49900,
      availableStock: 5,
      active: false,
    },
  ],
]);

const SAMPLE_WHOLESALE = new Map<string, WholesalePriceRecord>([
  [
    "AQP-PUR-001",
    {
      sku: "AQP-PUR-001",
      wholesalePricePaise: 949900,
      minOrderQty: 5,
    },
  ],
]);

describe("Domain Money, Pricing & RBAC Quote", () => {
  it("formats paise to INR cleanly", () => {
    expect(formatPaiseToInr(1299900)).toContain("12,999");
    expect(() => safeLineTotalPaise(100, -1)).toThrow(RangeError);
  });

  it("merges duplicate SKUs before stock and minimum checks", () => {
    const merged = mergeDuplicateCartItems([
      { sku: "AQP-PUR-001", qty: 2 },
      { sku: "AQP-PUR-001", qty: 3 },
    ]);
    expect(merged).toEqual([{ sku: "AQP-PUR-001", qty: 5 }]);
  });

  it("computes retail quote for active customer", () => {
    const quote = computeAuthoritativeQuote({
      buyerRole: "customer",
      buyerStatus: "active",
      requestedItems: [{ sku: "AQP-PUR-001", qty: 2 }],
      productsBySku: SAMPLE_PRODUCTS,
      wholesaleBySku: SAMPLE_WHOLESALE,
    });
    expect(quote.buyerTier).toBe("customer");
    expect(quote.totalPaise).toBe(2599800);
    expect(quote.itemsSnapshot[0]?.pricingTier).toBe("retail");
  });

  it("rejects pending dealer and enforces bulk minimum for active dealer", () => {
    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "dealer",
        buyerStatus: "pending",
        requestedItems: [{ sku: "AQP-PUR-001", qty: 5 }],
        productsBySku: SAMPLE_PRODUCTS,
        wholesaleBySku: SAMPLE_WHOLESALE,
      })
    ).toThrow(PricingValidationError);

    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "dealer",
        buyerStatus: "active",
        requestedItems: [{ sku: "AQP-PUR-001", qty: 3 }],
        productsBySku: SAMPLE_PRODUCTS,
        wholesaleBySku: SAMPLE_WHOLESALE,
      })
    ).toThrow(/at least 5/);

    const dealerQuote = computeAuthoritativeQuote({
      buyerRole: "dealer",
      buyerStatus: "active",
      requestedItems: [
        { sku: "AQP-PUR-001", qty: 2 },
        { sku: "AQP-PUR-001", qty: 3 },
      ],
      productsBySku: SAMPLE_PRODUCTS,
      wholesaleBySku: SAMPLE_WHOLESALE,
    });
    expect(dealerQuote.totalPaise).toBe(4749500);
    expect(dealerQuote.itemsSnapshot[0]?.pricingTier).toBe("wholesale");
  });

  it("rejects inactive products and stock overflow", () => {
    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "customer",
        buyerStatus: "active",
        requestedItems: [{ sku: "AQP-FLT-002", qty: 1 }],
        productsBySku: SAMPLE_PRODUCTS,
        wholesaleBySku: SAMPLE_WHOLESALE,
      })
    ).toThrow(/unavailable/);

    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "customer",
        buyerStatus: "active",
        requestedItems: [{ sku: "AQP-PUR-001", qty: 99 }],
        productsBySku: SAMPLE_PRODUCTS,
        wholesaleBySku: SAMPLE_WHOLESALE,
      })
    ).toThrow(/Only 10 unit/);
  });

  it("detects changed payload in canonical checkout fingerprint", () => {
    const addr = {
      recipient: "Arun",
      phone: "+919876543210",
      line1: "14 Anna Salai",
      city: "Chennai",
      state: "Tamil Nadu",
      pin: "600015",
      latitude: 13.0213,
      longitude: 80.2231,
    };
    const fp1 = canonicalCheckoutFingerprint({
      buyerUid: "u1",
      buyerRole: "customer",
      items: [{ sku: "AQP-PUR-001", qty: 1 }],
      address: addr,
    });
    const fp2 = canonicalCheckoutFingerprint({
      buyerUid: "u1",
      buyerRole: "customer",
      items: [{ sku: "AQP-PUR-001", qty: 2 }],
      address: addr,
    });
    expect(fp1).not.toBe(fp2);
  });
});

describe("Razorpay Signature & Order State Transitions", () => {
  it("verifies valid checkout HMAC and rejects tampered/short signatures", () => {
    const secret = "test_secret_12345";
    const orderId = "order_Test123";
    const paymentId = "pay_Test456";
    const validSig = createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayCheckoutSignature({
        storedProviderOrderId: orderId,
        paymentId,
        signature: validSig,
        secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayCheckoutSignature({
        storedProviderOrderId: orderId,
        paymentId,
        signature: validSig.slice(0, 10),
        secret,
      })
    ).toBe(false);

    expect(
      verifyRazorpayCheckoutSignature({
        storedProviderOrderId: "order_Other",
        paymentId,
        signature: validSig,
        secret,
      })
    ).toBe(false);
  });

  it("verifies raw webhook HMAC signature", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", id: "evt_1" });
    const webhookSecret = "whsec_test_999";
    const sig = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

    expect(verifyRazorpayWebhookSignature({ rawBody, signature: sig, webhookSecret })).toBe(
      true
    );
    expect(
      verifyRazorpayWebhookSignature({ rawBody: rawBody + " ", signature: sig, webhookSecret })
    ).toBe(false);
  });

  it("validates order lifecycle transitions", () => {
    expect(canTransitionOrderStatus("PLACED", "PROCESSING")).toBe(true);
    expect(canTransitionOrderStatus("DELIVERED", "CANCELLED")).toBe(false);
  });
});
