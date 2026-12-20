import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveAdmin,
} from "@/server/auth/verify-request";
import { adminOrderStatusSchema } from "@/server/schemas/phase3.schema";
import { transitionOrderStatus } from "@/server/services/phase3.service";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireActiveAdmin(req);
    const { id } = await context.params;
    const body = await req.json().catch(() => null);
    const parsed = adminOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid order status update."
      );
    }

    const result = await transitionOrderStatus({
      admin,
      orderId: id,
      nextStatus: parsed.data.orderStatus,
      note: parsed.data.note,
    });

    return NextResponse.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
