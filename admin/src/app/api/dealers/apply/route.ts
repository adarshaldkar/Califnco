import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { dealerApplySchema } from "@/server/schemas/phase3.schema";
import { applyForDealer } from "@/server/services/phase3.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const body = await req.json().catch(() => null);
    const parsed = dealerApplySchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid dealer application."
      );
    }

    const application = await applyForDealer({
      actor,
      businessName: parsed.data.businessName,
      gstNumber: parsed.data.gstNumber,
      phone: parsed.data.phone,
    });

    return NextResponse.json({ ok: true, application }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
