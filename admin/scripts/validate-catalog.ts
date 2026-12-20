import { readFileSync } from "node:fs";
import path from "node:path";

export interface CatalogItem {
  sku: string;
  name: string;
  category: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  imageVisualNotes: string;
  specifications: Record<string, string>;
  retailPricePaise: number;
  wholesalePricePaise: number;
  minOrderQty: number;
  availableStock: number;
  active: boolean;
  automationEnabled: boolean;
}

const EXPECTED_CATEGORY_COUNTS: Record<string, number> = {
  "Water purifiers": 15,
  "Water dispensers": 10,
  Pumps: 10,
  Filters: 12,
  Spares: 8,
};

async function checkImageEndpoint(url: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { ok: false, reason: `HTTP ${res.status}` };
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!/^image\/(jpeg|jpg|png|webp)/i.test(contentType)) {
      return { ok: false, reason: `Unexpected content-type '${contentType}'` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "Fetch error" };
  }
}

async function main() {
  const checkUrls = process.argv.includes("--check-urls");
  const catalogPath = path.resolve(process.cwd(), "..", "data", "catalog.json");
  const raw = readFileSync(catalogPath, "utf8");
  const items = JSON.parse(raw) as CatalogItem[];

  if (!Array.isArray(items)) {
    throw new Error("catalog.json must be a JSON array.");
  }

  if (items.length < 50) {
    throw new Error(`Expected >= 50 products, found ${items.length}.`);
  }

  const seenSkus = new Set<string>();
  const seenNames = new Set<string>();
  const categoryCounts: Record<string, number> = {};

  for (const item of items) {
    if (!/^AQP-[A-Z]{3}-[0-9]{3}$/.test(item.sku)) {
      throw new Error(`Invalid SKU format: ${item.sku}`);
    }
    if (seenSkus.has(item.sku)) {
      throw new Error(`Duplicate SKU found: ${item.sku}`);
    }
    seenSkus.add(item.sku);

    const normalizedName = item.name.trim().toLowerCase();
    if (seenNames.has(normalizedName)) {
      throw new Error(`Duplicate product name found: ${item.name}`);
    }
    seenNames.add(normalizedName);

    if (!(item.category in EXPECTED_CATEGORY_COUNTS)) {
      throw new Error(`Invalid category '${item.category}' for ${item.sku}`);
    }
    categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1;

    if (!Number.isSafeInteger(item.retailPricePaise) || item.retailPricePaise <= 0) {
      throw new Error(`Invalid retailPricePaise for ${item.sku}`);
    }
    if (!Number.isSafeInteger(item.wholesalePricePaise) || item.wholesalePricePaise <= 0) {
      throw new Error(`Invalid wholesalePricePaise for ${item.sku}`);
    }
    if (item.wholesalePricePaise >= item.retailPricePaise) {
      throw new Error(
        `Wholesale (${item.wholesalePricePaise}) must be strictly less than retail (${item.retailPricePaise}) for ${item.sku}`
      );
    }
    if (!Number.isSafeInteger(item.minOrderQty) || item.minOrderQty < 1) {
      throw new Error(`Invalid minOrderQty for ${item.sku}`);
    }
    if (!Number.isSafeInteger(item.availableStock) || item.availableStock < 0) {
      throw new Error(`Invalid availableStock for ${item.sku}`);
    }
    if (!item.imageUrl.startsWith("https://")) {
      throw new Error(`imageUrl must use HTTPS for ${item.sku}`);
    }
    if (!item.imageVisualNotes || item.imageVisualNotes.trim().length < 10) {
      throw new Error(`imageVisualNotes missing/short for ${item.sku}`);
    }
  }

  for (const [cat, expected] of Object.entries(EXPECTED_CATEGORY_COUNTS)) {
    const actual = categoryCounts[cat] ?? 0;
    if (actual !== expected) {
      throw new Error(`Category '${cat}' count mismatch: expected ${expected}, got ${actual}`);
    }
  }

  if (checkUrls) {
    console.log(`Checking live image MIME & HTTP 200 for ${items.length} products...`);
    const failures: string[] = [];
    for (const item of items) {
      const check = await checkImageEndpoint(item.imageUrl);
      if (!check.ok) {
        failures.push(`${item.sku}: ${check.reason} (${item.imageUrl})`);
      }
    }
    if (failures.length > 0) {
      throw new Error(`Image URL checks failed:\n${failures.join("\n")}`);
    }
  }

  console.log(
    `Catalog validation PASSED: ${items.length} unique SKUs across 5 categories (${JSON.stringify(categoryCounts)}).`
  );
}

main().catch((err) => {
  console.error("Catalog validation FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
