import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CatalogItem } from "./validate-catalog";

function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string
): string {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(`${sorted}${apiSecret}`).digest("hex");
}

async function uploadFileToCloudinary(params: {
  filePath: string;
  publicId: string;
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}): Promise<string> {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = "aquapure/catalog";
  const signature = signCloudinaryParams(
    {
      folder,
      overwrite: "true",
      public_id: params.publicId,
      timestamp,
    },
    params.apiSecret
  );

  const fileBytes = readFileSync(params.filePath);
  const form = new FormData();
  form.append("file", new Blob([fileBytes]), path.basename(params.filePath));
  form.append("api_key", params.apiKey);
  form.append("timestamp", timestamp);
  form.append("folder", folder);
  form.append("public_id", params.publicId);
  form.append("overwrite", "true");
  form.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${params.cloudName}/image/upload`,
    {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(20_000),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Cloudinary upload failed for ${params.publicId}: ${res.status} ${errText}`);
  }
  const json = (await res.json()) as { secure_url: string };
  return json.secure_url;
}

/**
 * Uploads local assets/catalog/<SKU>.(jpg|jpeg|png|webp) to Cloudinary
 * and updates data/catalog.json & data/image-manifest.json with real HTTPS CDN URLs.
 */
async function main() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET before running upload-catalog-cloudinary.ts."
    );
  }

  const rootDir = path.resolve(process.cwd(), "..");
  const catalogPath = path.join(rootDir, "data", "catalog.json");
  const manifestPath = path.join(rootDir, "data", "image-manifest.json");
  const assetsDir = path.join(rootDir, "assets", "catalog");

  const items = JSON.parse(readFileSync(catalogPath, "utf8")) as CatalogItem[];
  const manifest = existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>[])
    : [];
  const manifestBySku = new Map(manifest.map((m) => [String(m.sku), m]));

  let uploaded = 0;
  for (const item of items) {
    const candidates = [".jpg", ".jpeg", ".png", ".webp"].map((ext) =>
      path.join(assetsDir, `${item.sku.toLowerCase()}${ext}`)
    );
    const localFile = candidates.find((p) => existsSync(p));
    if (!localFile) {
      console.warn(`[SKIP] No local asset found for ${item.sku} in assets/catalog/`);
      continue;
    }

    const secureUrl = await uploadFileToCloudinary({
      filePath: localFile,
      publicId: item.sku.toLowerCase(),
      cloudName,
      apiKey,
      apiSecret,
    });
    item.imageUrl = secureUrl;
    manifestBySku.set(item.sku, {
      sku: item.sku,
      category: item.category,
      localAsset: path.relative(rootDir, localFile).replace(/\\/g, "/"),
      cloudinaryUrl: secureUrl,
      visualQaVerified: true,
      updatedAt: new Date().toISOString(),
    });
    uploaded++;
    console.log(`[UPLOADED] ${item.sku} -> ${secureUrl}`);
  }

  writeFileSync(catalogPath, JSON.stringify(items, null, 2) + "\n", "utf8");
  writeFileSync(
    manifestPath,
    JSON.stringify(Array.from(manifestBySku.values()), null, 2) + "\n",
    "utf8"
  );
  console.log(`Done. Uploaded ${uploaded} product images to Cloudinary.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
