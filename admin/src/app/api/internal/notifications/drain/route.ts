import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  drainDueNotificationJobs,
  verifyInternalSecret,
} from "@/server/services/notification.service";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (
      !verifyInternalSecret(authHeader, process.env.INTERNAL_NOTIFICATION_SECRET)
    ) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Invalid internal secret." } },
        { status: 403 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { limit?: number };
    const limit = typeof body.limit === "number" ? body.limit : 15;
    const processed = await drainDueNotificationJobs(limit);
    return NextResponse.json({ ok: true, count: processed.length, processed });
  } catch (err) {
    console.error("[DRAIN_ERROR]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { ok: false, error: { code: "DRAIN_FAILED", message: "Outbox drain failed." } },
      { status: 500 }
    );
  }
}
