import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveAdmin,
} from "@/server/auth/verify-request";
import { dealerDecisionSchema } from "@/server/schemas/phase3.schema";
import { decideDealerApplication } from "@/server/services/phase3.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const admin = await requireActiveAdmin(req);
    const { uid } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = dealerDecisionSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dealer decision payload."
      );
    }

    const result = await decideDealerApplication({
      admin,
      targetUid: uid,
      decision: parsed.data.decision,
      reason: parsed.data.reason,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
