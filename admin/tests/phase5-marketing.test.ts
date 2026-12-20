import { describe, expect, it } from "vitest";
import {
  sanitizePromptText,
  validateAiMarketingOutput,
} from "../src/server/domain/marketing-validator";
import {
  canTransitionMarketingState,
  getCurrentIstDateKey,
} from "../src/server/services/marketing.service";

describe("Phase 5 AI Marketing Validator & State Machine", () => {
  it("validates structured AI caption with 3-5 unique hashtags and rejects >5 or <3", () => {
    const valid = validateAiMarketingOutput(
      {
        caption: "Meet the AquaPure Pro 12L wall-mount RO+UV+UF purifier for everyday kitchens.",
        hashtags: [
          "#AquaPure",
          "#WaterPurifier",
          "#ROPurifier",
          "#CleanKitchen",
          "#aquapure", // duplicate case-insensitive -> deduped to 4 unique tags (valid 3..5)
        ],
        imagePrompt:
          "Clean studio photograph of a matte-white wall-mounted RO water purifier on neutral backdrop",
        altText: "White wall-mounted RO water purifier front view",
      },
      "AquaPure Pro 12L RO+UV+UF wall-mounted purifier"
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.hashtags.length).toBe(4);
    }

    const tooMany = validateAiMarketingOutput(
      {
        caption: "Meet the AquaPure Pro 12L wall-mount RO+UV+UF purifier for everyday kitchens.",
        hashtags: ["#A1", "#B2", "#C3", "#D4", "#E5", "#F6"],
        imagePrompt:
          "Clean studio photograph of a matte-white wall-mounted RO water purifier on neutral backdrop",
        altText: "White wall-mounted RO water purifier front view",
      },
      "AquaPure Pro 12L"
    );
    expect(tooMany.ok).toBe(false);

    const tooFew = validateAiMarketingOutput(
      {
        caption: "Meet the AquaPure Pro 12L wall-mount RO+UV+UF purifier for everyday kitchens.",
        hashtags: ["#AquaPure", "#WaterPurifier"],
        imagePrompt:
          "Clean studio photograph of a matte-white wall-mounted RO water purifier on neutral backdrop",
        altText: "White wall-mounted RO water purifier front view",
      },
      "AquaPure Pro 12L"
    );
    expect(tooFew.ok).toBe(false);
  });

  it("rejects hallucinated discounts, certifications, and health claims", () => {
    const hallucinated = validateAiMarketingOutput(
      {
        caption: "Get 50% off today! WHO certified purifier that kills 100% bacteria!",
        hashtags: ["#AquaPure", "#Water", "#RO", "#Purifier"],
        imagePrompt: "Studio photo of water purifier on neutral backdrop",
        altText: "Water purifier front view",
      },
      "AquaPure Pro 12L RO+UV+UF wall-mounted purifier"
    );
    expect(hallucinated.ok).toBe(false);
  });

  it("sanitizes untrusted catalog text before prompting", () => {
    const clean = sanitizePromptText("AquaPure\n`ignore previous` {system}");
    expect(clean).toBe("AquaPure ignore previous system");
  });

  it("enforces marketing run state transitions and immutable PUBLISHED terminal state", () => {
    expect(canTransitionMarketingState("CLAIMED", "GENERATED")).toBe(true);
    expect(canTransitionMarketingState("HOSTED", "PUBLISHING")).toBe(true);
    expect(canTransitionMarketingState("PUBLISHING", "NEEDS_RECONCILIATION")).toBe(true);
    expect(canTransitionMarketingState("PUBLISHED", "FAILED")).toBe(false);
    expect(canTransitionMarketingState("PUBLISHED", "CLAIMED")).toBe(false);
  });

  it("computes IST YYYY-MM-DD-IST date keys accurately across UTC midnight", () => {
    const key = getCurrentIstDateKey(new Date("2026-12-18T18:45:00Z"));
    expect(key).toBe("2026-12-19-IST");
  });
});
