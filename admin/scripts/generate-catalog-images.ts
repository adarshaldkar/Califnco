import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CatalogItem } from "./validate-catalog";

/**
 * Generates clean studio product images using Cloudflare Workers AI FLUX.1 schnell
 * into assets/catalog/<sku>.jpg (skipping SKUs that already have a local asset).
 * Budget-aware: supports --limit=N so you stay safely within the 10,000 neurons/day free tier.
 */
async function main() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const model =
    process.env.CLOUDFLARE_IMAGE_MODEL?.trim() ||
    "@cf/black-forest-labs/flux-1-schnell";

  if (!accountId || !apiToken) {
    throw new Error(
      "Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in your local environment."
    );
  }

  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const maxBatch = limitArg ? Number(limitArg.split("=")[1]) : 10;

  const rootDir = path.resolve(process.cwd(), "..");
  const catalogPath = path.join(rootDir, "data", "catalog.json");
  const assetsDir = path.join(rootDir, "assets", "catalog");
  mkdirSync(assetsDir, { recursive: true });

  const items = JSON.parse(readFileSync(catalogPath, "utf8")) as CatalogItem[];
  let generated = 0;

  for (const item of items) {
    if (generated >= maxBatch) break;
    const outFile = path.join(assetsDir, `${item.sku.toLowerCase()}.jpg`);
    if (existsSync(outFile)) continue;

    const prompt = `Clean premium e-commerce studio product photograph of ${item.imageVisualNotes}. Front three-quarter angle, single centered product, neutral light gray-white studio backdrop, sharp focus, realistic reflections, no text, no brand logos, square composition.`;

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(
        accountId
      )}/ai/run/${model}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(30_000),
      }
    );

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Cloudflare AI failed on ${item.sku}: ${res.status} ${txt}`);
    }

    const contentType = res.headers.get("content-type") ?? "";
    let imageBuffer: Buffer;
    if (contentType.includes("application/json")) {
      const json = (await res.json()) as { result?: { image?: string } };
      const b64 = json.result?.image;
      if (!b64) throw new Error(`Missing base64 image in JSON response for ${item.sku}`);
      imageBuffer = Buffer.from(b64, "base64");
    } else {
      imageBuffer = Buffer.from(await res.arrayBuffer());
    }

    writeFileSync(outFile, imageBuffer);
    generated++;
    console.log(`[GENERATED ${generated}/${maxBatch}] ${item.sku} -> ${outFile}`);
  }

  console.log(`Batch complete. Generated ${generated} studio asset(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
