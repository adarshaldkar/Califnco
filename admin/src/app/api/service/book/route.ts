import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveBuyer,
} from "@/server/auth/verify-request";
import { createServiceBookingSchema } from "@/server/schemas/phase3.schema";
import { createServiceBooking } from "@/server/services/phase3.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActiveBuyer(req);
    const body = await req.json().catch(() => null);
    const parsed = createServiceBookingSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid service booking payload."
      );
    }

    const booking = await createServiceBooking({
      actor,
      serviceType: parsed.data.serviceType,
      productName: parsed.data.productName,
      preferredDate: parsed.data.preferredDate,
      preferredSlot: parsed.data.preferredSlot,
      issueNotes: parsed.data.issueNotes,
      relatedOrderId: parsed.data.relatedOrderId,
      address: parsed.data.address,
    });

    return NextResponse.json({ ok: true, booking }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
