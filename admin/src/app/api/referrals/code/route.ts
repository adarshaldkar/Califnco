import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handleApiError, requireAuthenticatedProfile } from "@/server/auth/verify-request";
import { ensureUserReferralCode } from "@/server/services/referral.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const result = await ensureUserReferralCode(actor.uid);
    return NextResponse.json({ ok: true, ...result }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
