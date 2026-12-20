import { readFileSync } from "node:fs";
import path from "node:path";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "../src/server/config/firebase-admin";

interface CatalogEntry {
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

async function main() {
  const catalogPath = path.resolve(process.cwd(), "..", "data", "catalog.json");
  const raw = readFileSync(catalogPath, "utf8");
  const items = JSON.parse(raw) as CatalogEntry[];

  const resetStock = process.argv.includes("--reset-stock");
  const dryRun = process.argv.includes("--dry-run");
  const db = adminDb();

  console.log(
    `Loaded ${items.length} products from data/catalog.json (dryRun=${dryRun}, resetStock=${resetStock})`
  );

  for (const item of items) {
    if (item.wholesalePricePaise >= item.retailPricePaise) {
      throw new Error(`Invalid pricing for ${item.sku}: wholesale must be < retail.`);
    }
    if (dryRun) {
      console.log(`[DRY-RUN] ${item.sku} -> ${item.name} (${item.category})`);
      continue;
    }

    const productRef = db.collection("products").doc(item.sku);
    const wholesaleRef = db.collection("wholesalePrices").doc(item.sku);
    const existing = await productRef.get();

    const productPayload: Record<string, unknown> = {
      sku: item.sku,
      name: item.name,
      category: item.category,
      description: item.description,
      imageUrl: item.imageUrl,
      imageAlt: item.imageAlt,
      imageVisualNotes: item.imageVisualNotes,
      specifications: item.specifications,
      retailPricePaise: item.retailPricePaise,
      active: item.active,
      automationEnabled: item.automationEnabled,
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (!existing.exists || resetStock) {
      productPayload.availableStock = item.availableStock;
    }
    if (!existing.exists) {
      productPayload.createdAt = FieldValue.serverTimestamp();
    }

    await productRef.set(productPayload, { merge: true });
    await wholesaleRef.set(
      {
        sku: item.sku,
        wholesalePricePaise: item.wholesalePricePaise,
        minOrderQty: item.minOrderQty,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  console.log("Seed completed cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
