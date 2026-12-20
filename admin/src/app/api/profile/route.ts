import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { updateProfileSchema } from "@/server/schemas/phase3.schema";
import { updateOwnProfile } from "@/server/services/phase3.service";

export async function PATCH(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const body = await req.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid profile update payload."
      );
    }

    const profile = await updateOwnProfile({
      actor,
      name: parsed.data.name,
      phone: parsed.data.phone,
    });
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    return handleApiError(err);
  }
}
