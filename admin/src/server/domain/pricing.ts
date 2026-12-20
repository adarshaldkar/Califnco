import { safeLineTotalPaise, sumPaise } from "./money";
import type { UserRole, UserStatus } from "./order-state";

export interface CatalogProductRecord {
  sku: string;
  name: string;
  category: string;
  imageUrl: string;
  retailPricePaise: number;
  availableStock: number;
  active: boolean;
}

export interface WholesalePriceRecord {
  sku: string;
  wholesalePricePaise: number;
  minOrderQty: number;
}

export interface QuotedLineItem {
  sku: string;
  name: string;
  category: string;
  imageUrl: string;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  pricingTier: "retail" | "wholesale";
}

export class PricingValidationError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Merges duplicate SKUs in a cart payload before enforcing bulk minimums and stock bounds.
 */
export function mergeDuplicateCartItems(
  items: ReadonlyArray<{ sku: string; qty: number }>
): Array<{ sku: string; qty: number }> {
  const merged = new Map<string, number>();

  for (const item of items) {
    const sku = item.sku.trim();
    if (!sku) {
      throw new PricingValidationError("INVALID_SKU", "Product SKU is required.");
    }
    if (!Number.isSafeInteger(item.qty) || item.qty <= 0 || item.qty > 1000) {
      throw new PricingValidationError(
        "INVALID_QTY",
        `Quantity for ${sku} must be an integer between 1 and 1000.`
      );
    }
    const nextQty = (merged.get(sku) ?? 0) + item.qty;
    if (nextQty > 1000) {
      throw new PricingValidationError(
        "MAX_QTY_EXCEEDED",
        `Combined quantity for ${sku} exceeds limit (1000).`
      );
    }
    merged.set(sku, nextQty);
  }

  if (merged.size === 0 || merged.size > 50) {
    throw new PricingValidationError(
      "INVALID_CART_SIZE",
      "Cart must contain between 1 and 50 distinct products."
    );
  }

  return Array.from(merged.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([sku, qty]) => ({ sku, qty }));
}

/**
 * Computes authoritative integer-paise line items and totals from Firestore product & wholesale docs.
 */
export function computeAuthoritativeQuote(params: {
  buyerRole: UserRole;
  buyerStatus: UserStatus;
  requestedItems: ReadonlyArray<{ sku: string; qty: number }>;
  productsBySku: ReadonlyMap<string, CatalogProductRecord>;
  wholesaleBySku: ReadonlyMap<string, WholesalePriceRecord>;
}): {
  buyerTier: "customer" | "dealer";
  itemsSnapshot: QuotedLineItem[];
  totalPaise: number;
} {
  if (params.buyerStatus !== "active") {
    throw new PricingValidationError(
      "ACCOUNT_NOT_ACTIVE",
      "Only active accounts can place orders.",
      403
    );
  }
  if (params.buyerRole !== "customer" && params.buyerRole !== "dealer") {
    throw new PricingValidationError(
      "ROLE_NOT_ELIGIBLE",
      "Admin accounts cannot place retail or dealer checkout orders.",
      403
    );
  }

  const normalized = mergeDuplicateCartItems(params.requestedItems);
  const isDealer = params.buyerRole === "dealer";
  const itemsSnapshot: QuotedLineItem[] = [];

  for (const { sku, qty } of normalized) {
    const product = params.productsBySku.get(sku);
    if (!product) {
      throw new PricingValidationError("PRODUCT_NOT_FOUND", `Product ${sku} not found.`, 404);
    }
    if (!product.active) {
      throw new PricingValidationError(
        "PRODUCT_INACTIVE",
        `Product ${product.name} is currently unavailable.`,
        409
      );
    }
    if (!Number.isSafeInteger(product.availableStock) || product.availableStock < qty) {
      throw new PricingValidationError(
        "INSUFFICIENT_STOCK",
        `Only ${product.availableStock} unit(s) left for ${product.name}.`,
        409
      );
    }

    let unitPricePaise = product.retailPricePaise;
    let pricingTier: "retail" | "wholesale" = "retail";

    if (isDealer) {
      const wholesale = params.wholesaleBySku.get(sku);
      if (!wholesale) {
        throw new PricingValidationError(
          "WHOLESALE_UNAVAILABLE",
          `Wholesale pricing is not configured for ${product.name}.`,
          409
        );
      }
      if (qty < wholesale.minOrderQty) {
        throw new PricingValidationError(
          "BULK_MIN_NOT_MET",
          `Dealer bulk order for ${product.name} requires at least ${wholesale.minOrderQty} units.`,
          400
        );
      }
      unitPricePaise = wholesale.wholesalePricePaise;
      pricingTier = "wholesale";
    }

    const lineTotalPaise = safeLineTotalPaise(unitPricePaise, qty);
    itemsSnapshot.push({
      sku: product.sku,
      name: product.name,
      category: product.category,
      imageUrl: product.imageUrl,
      qty,
      unitPricePaise,
      lineTotalPaise,
      pricingTier,
    });
  }

  const totalPaise = sumPaise(itemsSnapshot.map((i) => i.lineTotalPaise));
  return {
    buyerTier: isDealer ? "dealer" : "customer",
    itemsSnapshot,
    totalPaise,
  };
}
