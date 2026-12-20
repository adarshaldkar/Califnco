import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { claimReferralSchema } from "@/server/schemas/referral.schema";
import { claimReferralCode } from "@/server/services/referral.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const body = await req.json().catch(() => null);
    const parsed = claimReferralSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid referral code."
      );
    }

    const result = await claimReferralCode({
      claimerUid: actor.uid,
      rawCode: parsed.data.code,
    });
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
