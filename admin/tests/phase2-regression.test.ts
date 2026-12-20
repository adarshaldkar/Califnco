import { describe, expect, it } from "vitest";
import {
  computeAuthoritativeQuote,
  mergeDuplicateCartItems,
  PricingValidationError,
  type CatalogProductRecord,
  type WholesalePriceRecord,
} from "../src/server/domain/pricing";
import { createCheckoutSchema } from "../src/server/schemas/checkout.schema";

const MULTI_CATEGORY_PRODUCTS = new Map<string, CatalogProductRecord>([
  [
    "AQP-PUR-001",
    {
      sku: "AQP-PUR-001",
      name: "AquaPure Pro 12L",
      category: "Water purifiers",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/aquapure/aqp-pur-001.jpg",
      retailPricePaise: 1299900,
      availableStock: 10,
      active: true,
    },
  ],
  [
    "AQP-PMP-001",
    {
      sku: "AQP-PMP-001",
      name: "HydroForce 75 GPD Pump",
      category: "Pumps",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/aquapure/aqp-pmp-001.jpg",
      retailPricePaise: 189900,
      availableStock: 15,
      active: true,
    },
  ],
  [
    "AQP-FLT-001",
    {
      sku: "AQP-FLT-001",
      name: "Spun-PP 5 Micron Filter",
      category: "Filters",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/aquapure/aqp-flt-001.jpg",
      retailPricePaise: 24900,
      availableStock: 20,
      active: true,
    },
  ],
  [
    "AQP-SPR-001",
    {
      sku: "AQP-SPR-001",
      name: "Digital Pocket TDS Meter",
      category: "Spares",
      imageUrl: "https://res.cloudinary.com/demo/image/upload/v1/aquapure/aqp-spr-001.jpg",
      retailPricePaise: 39900,
      availableStock: 4,
      active: false,
    },
  ],
]);

const WHOLESALE_MAP = new Map<string, WholesalePriceRecord>([
  ["AQP-PUR-001", { sku: "AQP-PUR-001", wholesalePricePaise: 949900, minOrderQty: 5 }],
  ["AQP-PMP-001", { sku: "AQP-PMP-001", wholesalePricePaise: 134900, minOrderQty: 5 }],
  ["AQP-FLT-001", { sku: "AQP-FLT-001", wholesalePricePaise: 12900, minOrderQty: 5 }],
]);

describe("Phase 2 Multi-Item Checkout & Edge-Case Regression", () => {
  it("computes exact multi-category quote for customer and merges duplicate SKUs", () => {
    const quote = computeAuthoritativeQuote({
      buyerRole: "customer",
      buyerStatus: "active",
      requestedItems: [
        { sku: "AQP-PUR-001", qty: 1 },
        { sku: "AQP-PMP-001", qty: 2 },
        { sku: "AQP-FLT-001", qty: 3 },
        { sku: "AQP-FLT-001", qty: 2 },
      ],
      productsBySku: MULTI_CATEGORY_PRODUCTS,
      wholesaleBySku: WHOLESALE_MAP,
    });

    // 1*1299900 + 2*189900 + 5*24900 = 1299900 + 379800 + 124500 = 1804200
    expect(quote.itemsSnapshot.length).toBe(3);
    expect(quote.totalPaise).toBe(1804200);
  });

  it("blocks entire multi-item checkout if any single item becomes inactive or exceeds stock", () => {
    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "customer",
        buyerStatus: "active",
        requestedItems: [
          { sku: "AQP-PUR-001", qty: 1 },
          { sku: "AQP-SPR-001", qty: 1 },
        ],
        productsBySku: MULTI_CATEGORY_PRODUCTS,
        wholesaleBySku: WHOLESALE_MAP,
      })
    ).toThrow(/unavailable/);

    expect(() =>
      computeAuthoritativeQuote({
        buyerRole: "customer",
        buyerStatus: "active",
        requestedItems: [
          { sku: "AQP-PMP-001", qty: 8 },
          { sku: "AQP-PMP-001", qty: 8 },
        ],
        productsBySku: MULTI_CATEGORY_PRODUCTS,
        wholesaleBySku: WHOLESALE_MAP,
      })
    ).toThrow(/Only 15 unit/);
  });

  it("rejects zero, negative, fractional, and oversized quantities", () => {
    expect(() => mergeDuplicateCartItems([{ sku: "AQP-PUR-001", qty: 0 }])).toThrow(
      PricingValidationError
    );
    expect(() => mergeDuplicateCartItems([{ sku: "AQP-PUR-001", qty: -2 }])).toThrow(
      PricingValidationError
    );
    expect(() => mergeDuplicateCartItems([{ sku: "AQP-PUR-001", qty: 1.5 }])).toThrow(
      PricingValidationError
    );
    expect(() =>
      mergeDuplicateCartItems([
        { sku: "AQP-PUR-001", qty: 600 },
        { sku: "AQP-PUR-001", qty: 500 },
      ])
    ).toThrow(/exceeds limit/);
  });

  it("blocks disabled/rejected dealer from wholesale quote and validates coordinates", () => {
    for (const badStatus of ["pending", "rejected", "disabled"] as const) {
      expect(() =>
        computeAuthoritativeQuote({
          buyerRole: "dealer",
          buyerStatus: badStatus,
          requestedItems: [{ sku: "AQP-PUR-001", qty: 5 }],
          productsBySku: MULTI_CATEGORY_PRODUCTS,
          wholesaleBySku: WHOLESALE_MAP,
        })
      ).toThrow(/Only active accounts/);
    }

    expect(
      createCheckoutSchema.safeParse({
        idempotencyKey: "chk_123456789012",
        items: [{ sku: "AQP-PUR-001", qty: 1 }],
        address: {
          label: "Home",
          recipient: "Arun",
          phone: "+919876543210",
          line1: "14 Anna Salai",
          city: "Chennai",
          state: "Tamil Nadu",
          pin: "600015",
          latitude: 120,
          longitude: 80.22,
        },
      }).success
    ).toBe(false);
  });
});
