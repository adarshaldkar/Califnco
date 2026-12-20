import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { ApiError } from "@/server/auth/verify-request";
import type { InitProfileInput } from "@/server/schemas/auth.schema";

/**
 * Create-if-absent profile initialization. Never resets an existing user's role/status.
 */
export async function initializeUserProfile(params: {
  uid: string;
  email: string;
  input: InitProfileInput;
}) {
  const db = adminDb();
  const userRef = db.collection("users").doc(params.uid);
  const appRef = db.collection("dealerApplications").doc(params.uid);

  if (params.input.intendedRole === "dealer" && !params.input.businessName) {
    throw new ApiError(
      400,
      "BUSINESS_NAME_REQUIRED",
      "Business name is required when applying as a dealer."
    );
  }

  return db.runTransaction(async (tx) => {
    const existingSnap = await tx.get(userRef);
    if (existingSnap.exists) {
      const existing = existingSnap.data()!;
      return {
        created: false,
        profile: {
          uid: params.uid,
          email: existing.email,
          name: existing.name,
          phone: existing.phone,
          role: existing.role,
          status: existing.status,
        },
      };
    }

    const isDealer = params.input.intendedRole === "dealer";
    const profileDoc = {
      uid: params.uid,
      email: params.email,
      name: params.input.name,
      phone: params.input.phone,
      role: isDealer ? "dealer" : "customer",
      status: isDealer ? "pending" : "active",
      businessName: isDealer ? params.input.businessName ?? "" : null,
      gstNumber: isDealer ? params.input.gstNumber ?? null : null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    tx.set(userRef, profileDoc);

    if (isDealer) {
      tx.set(appRef, {
        uid: params.uid,
        applicantName: params.input.name,
        email: params.email,
        phone: params.input.phone,
        businessName: params.input.businessName ?? "",
        gstNumber: params.input.gstNumber ?? null,
        state: "PENDING",
        decisionReason: null,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return {
      created: true,
      profile: {
        uid: params.uid,
        email: profileDoc.email,
        name: profileDoc.name,
        phone: profileDoc.phone,
        role: profileDoc.role,
        status: profileDoc.status,
      },
    };
  });
}
