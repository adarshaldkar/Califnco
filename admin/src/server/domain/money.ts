import { createHash } from "node:crypto";

export const MAX_SAFE_ORDER_PAISE = 1_000_000_000; // ₹1,00,00,000 safety cap per order

/**
 * Formats integer paise into Indian Rupee display text (e.g. 1299900 -> "₹12,999.00").
 */
export function formatPaiseToInr(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise < 0) {
    throw new RangeError(`Invalid paise amount: ${paise}`);
  }
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Computes line item total in integer paise with strict overflow & bounds checks.
 */
export function safeLineTotalPaise(unitPricePaise: number, qty: number): number {
  if (!Number.isSafeInteger(unitPricePaise) || unitPricePaise <= 0) {
    throw new RangeError(`Invalid unit price paise: ${unitPricePaise}`);
  }
  if (!Number.isSafeInteger(qty) || qty <= 0 || qty > 1000) {
    throw new RangeError(`Invalid item quantity: ${qty}`);
  }
  const total = unitPricePaise * qty;
  if (!Number.isSafeInteger(total) || total > MAX_SAFE_ORDER_PAISE) {
    throw new RangeError(`Line total exceeds safe order limit: ${total}`);
  }
  return total;
}

/**
 * Sums integer paise amounts safely.
 */
export function sumPaise(amounts: readonly number[]): number {
  let acc = 0;
  for (const amount of amounts) {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new RangeError(`Invalid paise component: ${amount}`);
    }
    acc += amount;
    if (!Number.isSafeInteger(acc) || acc > MAX_SAFE_ORDER_PAISE) {
      throw new RangeError(`Order total exceeds safe limit: ${acc}`);
    }
  }
  return acc;
}

/**
 * Produces a deterministic SHA-256 fingerprint for a checkout payload
 * so reusing an idempotency key with modified items/address returns 409 Conflict.
 */
export function canonicalCheckoutFingerprint(input: {
  buyerUid: string;
  buyerRole: string;
  items: ReadonlyArray<{ sku: string; qty: number }>;
  address: {
    recipient: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    pin: string;
    latitude: number;
    longitude: number;
  };
}): string {
  const sortedItems = [...input.items]
    .sort((a, b) => a.sku.localeCompare(b.sku))
    .map((item) => ({ sku: item.sku.trim(), qty: item.qty }));

  const canonical = {
    buyerUid: input.buyerUid,
    buyerRole: input.buyerRole,
    items: sortedItems,
    address: {
      recipient: input.address.recipient.trim(),
      phone: input.address.phone.trim(),
      line1: input.address.line1.trim(),
      city: input.address.city.trim(),
      state: input.address.state.trim(),
      pin: input.address.pin.trim(),
      latitude: Number(input.address.latitude.toFixed(6)),
      longitude: Number(input.address.longitude.toFixed(6)),
    },
  };

  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}
