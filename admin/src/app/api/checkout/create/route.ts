import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireActiveBuyer,
} from "@/server/auth/verify-request";
import { createCheckoutSchema } from "@/server/schemas/checkout.schema";
import { createCheckoutSession } from "@/server/services/checkout.service";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireActiveBuyer(req);
    const body = await req.json().catch(() => null);
    const parsed = createCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid checkout payload."
      );
    }

    const result = await createCheckoutSession({
      actor,
      input: parsed.data,
    });

    return NextResponse.json({ ok: true, checkout: result }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
