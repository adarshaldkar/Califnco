import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { getCheckoutStatusForOwner } from "@/server/services/checkout.service";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const { id } = await context.params;
    const checkout = await getCheckoutStatusForOwner({
      actor,
      checkoutId: id,
    });
    return NextResponse.json({ ok: true, checkout }, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
