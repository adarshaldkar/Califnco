import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { unregisterUserDeviceToken } from "@/server/services/notification.service";

const unregisterDeviceSchema = z
  .object({
    fid: z.string().trim().min(11).max(256).optional(),
    fcmToken: z.string().trim().min(11).max(512).optional(),
  })
  .refine((data) => Boolean(data.fid || data.fcmToken), {
    message: "Either fid or fcmToken is required.",
  });

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const body = await req.json().catch(() => null);
    const parsed = unregisterDeviceSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid device unregistration payload."
      );
    }

    const res = await unregisterUserDeviceToken({
      uid: actor.uid,
      targetValue: parsed.data.fid ?? parsed.data.fcmToken!,
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleApiError(err);
  }
}
