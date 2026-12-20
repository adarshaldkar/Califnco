import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ApiError,
  handleApiError,
  verifyFirebaseUser,
} from "@/server/auth/verify-request";
import { initProfileSchema } from "@/server/schemas/auth.schema";
import { initializeUserProfile } from "@/server/services/auth.service";

export async function POST(req: NextRequest) {
  try {
    const verified = await verifyFirebaseUser(req);
    const body = await req.json().catch(() => null);
    const parsed = initProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid profile payload."
      );
    }

    const result = await initializeUserProfile({
      uid: verified.uid,
      email: verified.email,
      input: parsed.data,
    });

    return NextResponse.json({ ok: true, ...result }, { status: result.created ? 201 : 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
