import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handleApiError } from "@/server/auth/verify-request";
import { checkpointMarketingRun } from "@/server/services/marketing.service";
import { verifyInternalSecret } from "@/server/services/notification.service";

const checkpointSchema = z.object({
  leaseToken: z.string().trim().min(8).max(120),
  state: z.enum([
    "GENERATED",
    "HOSTED",
    "CONTAINER_CREATED",
    "PUBLISHING",
    "PUBLISHED",
    "FAILED",
    "NEEDS_RECONCILIATION",
  ]),
  caption: z.string().trim().max(2200).optional(),
  hashtags: z.array(z.string().trim()).max(15).optional(),
  imagePrompt: z.string().trim().max(800).optional(),
  altText: z.string().trim().max(400).optional(),
  imageUrl: z.string().url().optional(),
  providerContainerId: z.string().trim().max(120).optional(),
  mediaId: z.string().trim().max(120).optional(),
  permalink: z.string().url().optional(),
  lastError: z.string().trim().max(400).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ date: string }> }
) {
  try {
    if (
      !verifyInternalSecret(
        req.headers.get("authorization"),
        process.env.INTERNAL_MARKETING_SECRET
      )
    ) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid marketing secret." } },
        { status: 403 }
      );
    }

    const { date } = await context.params;
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}-IST$/.test(date)) {
      throw new ApiError(
        400,
        "INVALID_DATE_KEY",
        "Date key must match YYYY-MM-DD-IST."
      );
    }

    const body = await req.json().catch(() => null);
    const parsed = checkpointSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid checkpoint payload."
      );
    }

    const result = await checkpointMarketingRun({
      dateKey: date,
      leaseToken: parsed.data.leaseToken,
      nextState: parsed.data.state,
      caption: parsed.data.caption,
      hashtags: parsed.data.hashtags,
      imagePrompt: parsed.data.imagePrompt,
      altText: parsed.data.altText,
      imageUrl: parsed.data.imageUrl,
      providerContainerId: parsed.data.providerContainerId,
      mediaId: parsed.data.mediaId,
      permalink: parsed.data.permalink,
      lastError: parsed.data.lastError,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
