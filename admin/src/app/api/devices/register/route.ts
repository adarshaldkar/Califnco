import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ApiError,
  handleApiError,
  requireAuthenticatedProfile,
} from "@/server/auth/verify-request";
import { registerUserDeviceToken } from "@/server/services/notification.service";

const registerDeviceSchema = z
  .object({
    fid: z.string().trim().min(11).max(256).optional(),
    fcmToken: z.string().trim().min(11).max(512).optional(),
    targetType: z.enum(["fid", "token"]).optional(),
    platform: z.enum(["android", "web", "ios"]).default("android"),
  })
  .refine((data) => Boolean(data.fid || data.fcmToken), {
    message: "Either fid or fcmToken is required.",
  });

export async function POST(req: NextRequest) {
  try {
    const actor = await requireAuthenticatedProfile(req);
    const body = await req.json().catch(() => null);
    const parsed = registerDeviceSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid device registration payload."
      );
    }

    const targetValue = parsed.data.fid ?? parsed.data.fcmToken!;
    const targetType =
      parsed.data.targetType ?? (parsed.data.fid ? "fid" : "token");

    const res = await registerUserDeviceToken({
      uid: actor.uid,
      targetValue,
      targetType,
      platform: parsed.data.platform,
    });
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return handleApiError(err);
  }
}
