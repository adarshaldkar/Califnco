import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { handleApiError } from "@/server/auth/verify-request";
import { claimDailyMarketingRun } from "@/server/services/marketing.service";
import { verifyInternalSecret } from "@/server/services/notification.service";

export async function POST(req: NextRequest) {
  try {
    if (
      !verifyInternalSecret(
        req.headers.get("authorization"),
        process.env.INTERNAL_MARKETING_SECRET
      )
    ) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid marketing secret." } },
        { status: 403 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      allowReuseArtifacts?: boolean;
    };
    const claim = await claimDailyMarketingRun({
      allowReuseArtifacts: body.allowReuseArtifacts !== false,
    });
    return NextResponse.json({ ok: true, ...claim });
  } catch (err) {
    return handleApiError(err);
  }
}
