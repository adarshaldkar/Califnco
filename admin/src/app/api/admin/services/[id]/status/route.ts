import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveAdmin,
} from "@/server/auth/verify-request";
import { adminServiceStatusSchema } from "@/server/schemas/phase3.schema";
import { transitionServiceState } from "@/server/services/phase3.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireActiveAdmin(req);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = adminServiceStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid service update payload."
      );
    }

    const result = await transitionServiceState({
      admin,
      bookingId: id,
      nextState: parsed.data.state,
      customerNote: parsed.data.customerNote,
      adminPrivateNote: parsed.data.adminPrivateNote,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
