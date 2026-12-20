import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/server/config/firebase-admin";
import type { UserRole, UserStatus } from "@/server/domain/order-state";

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface AuthenticatedActor {
  uid: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  name: string;
  phone: string;
}

export function extractBearerToken(req: NextRequest): string {
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "UNAUTHORIZED", "Missing or malformed Authorization header.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "Bearer token is empty.");
  }
  return token;
}

export async function verifyFirebaseUser(req: NextRequest): Promise<{
  uid: string;
  email: string;
}> {
  const token = extractBearerToken(req);
  try {
    const decoded = await adminAuth().verifyIdToken(token, true);
    return {
      uid: decoded.uid,
      email: decoded.email ?? "",
    };
  } catch {
    throw new ApiError(401, "INVALID_TOKEN", "Invalid or expired Firebase ID token.");
  }
}

export async function requireAuthenticatedProfile(
  req: NextRequest
): Promise<AuthenticatedActor> {
  const verified = await verifyFirebaseUser(req);
  const snap = await adminDb().collection("users").doc(verified.uid).get();
  if (!snap.exists) {
    throw new ApiError(
      403,
      "PROFILE_NOT_INITIALIZED",
      "User profile has not been initialized."
    );
  }
  const data = snap.data()!;
  return {
    uid: verified.uid,
    email: (data.email as string) || verified.email,
    role: data.role as UserRole,
    status: data.status as UserStatus,
    name: (data.name as string) || "",
    phone: (data.phone as string) || "",
  };
}

export async function requireActiveBuyer(req: NextRequest): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedProfile(req);
  if (actor.status !== "active") {
    throw new ApiError(403, "ACCOUNT_NOT_ACTIVE", "Account is not active for checkout.");
  }
  if (actor.role !== "customer" && actor.role !== "dealer") {
    throw new ApiError(403, "ROLE_FORBIDDEN", "Only customers or approved dealers can place orders.");
  }
  return actor;
}

export async function requireActiveAdmin(req: NextRequest): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedProfile(req);
  if (actor.role !== "admin" || actor.status !== "active") {
    throw new ApiError(403, "ADMIN_REQUIRED", "Administrator privileges required.");
  }
  return actor;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message } },
      { status: err.statusCode }
    );
  }
  console.error("[API_ERROR]", err instanceof Error ? err.message : err);
  return NextResponse.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred.",
      },
    },
    { status: 500 }
  );
}
