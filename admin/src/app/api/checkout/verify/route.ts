import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveBuyer,
} from "@/server/auth/verify-request";
import { verifyCheckoutSchema } from "@/server/schemas/checkout.schema";
import { verifyAndFinalizeCheckout } from "@/server/services/checkout.service";
import { dispatchOrderNotificationsImmediate } from "@/server/services/notification.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActiveBuyer(req);
    const body = await req.json().catch(() => null);
    const parsed = verifyCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid verification payload."
      );
    }

    const result = await verifyAndFinalizeCheckout({
      actor,
      input: parsed.data,
    });

    let notificationChannels: unknown[] = [];
    if (!result.alreadyFinalized && result.orderId) {
      notificationChannels = await dispatchOrderNotificationsImmediate(
        result.orderId
      );
    }

    return NextResponse.json(
      { ok: true, result: { ...result, notificationChannels } },
      { status: 200 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
