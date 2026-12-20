import { z } from "zod";

export const marketingOutputSchema = z.object({
  caption: z.string().trim().min(20).max(1800),
  hashtags: z
    .array(
      z
        .string()
        .trim()
        .regex(/^#[a-zA-Z0-9_]{2,40}$/, "Hashtag must start with # and contain alphanumeric/underscore.")
    )
    .min(3)
    .max(5),
  imagePrompt: z.string().trim().min(20).max(600),
  altText: z.string().trim().min(10).max(300),
});

export type MarketingOutput = z.infer<typeof marketingOutputSchema>;

const FORBIDDEN_CLAIMS_PATTERN =
  /\b(100%\s*pure|100%\s*bacteria|who\s*certified|iso\s*certified|fda\s*approved|cures?|medical|50%\s*off|flat\s*\d+%\s*discount|free\s*shipping|guaranteed\s*health)\b/i;

export function sanitizePromptText(raw: string, maxLen = 400): string {
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[`{}<>]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function validateAiMarketingOutput(
  candidate: unknown,
  suppliedFactsText: string
): { ok: true; data: MarketingOutput } | { ok: false; reason: string } {
  const parsed = marketingOutputSchema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      reason: parsed.error.issues[0]?.message ?? "Invalid marketing JSON schema.",
    };
  }

  const combinedText = `${parsed.data.caption} ${parsed.data.altText}`;
  const forbiddenMatch = combinedText.match(FORBIDDEN_CLAIMS_PATTERN);
  if (forbiddenMatch) {
    const token = forbiddenMatch[0].toLowerCase();
    if (!suppliedFactsText.toLowerCase().includes(token)) {
      return {
        ok: false,
        reason: `Unverified claim detected in AI output: "${forbiddenMatch[0]}"`,
      };
    }
  }

  // Deduplicate hashtags case-insensitively
  const seenTags = new Set<string>();
  const uniqueTags: string[] = [];
  for (const tag of parsed.data.hashtags) {
    const key = tag.toLowerCase();
    if (!seenTags.has(key)) {
      seenTags.add(key);
      uniqueTags.push(tag);
    }
  }
  if (uniqueTags.length < 3 || uniqueTags.length > 5) {
    return {
      ok: false,
      reason: "Between 3 and 5 unique hashtags are required.",
    };
  }

  return {
    ok: true,
    data: {
      ...parsed.data,
      hashtags: uniqueTags.slice(0, 5),
    },
  };
}
