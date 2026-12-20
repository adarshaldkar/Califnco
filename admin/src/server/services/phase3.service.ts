import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/server/config/firebase-admin";
import { ApiError, type AuthenticatedActor } from "@/server/auth/verify-request";
import {
  canTransitionOrderStatus,
  canTransitionServiceState,
  type OrderStatus,
  type ServiceState,
} from "@/server/domain/order-state";

export async function updateOwnProfile(params: {
  actor: AuthenticatedActor;
  name: string;
  phone: string;
}) {
  const userRef = adminDb().collection("users").doc(params.actor.uid);
  await userRef.update({
    name: params.name,
    phone: params.phone,
    updatedAt: FieldValue.serverTimestamp(),
  });
  return {
    uid: params.actor.uid,
    name: params.name,
    phone: params.phone,
  };
}

export async function applyForDealer(params: {
  actor: AuthenticatedActor;
  businessName: string;
  gstNumber?: string;
  phone?: string;
}) {
  const { actor } = params;
  if (actor.role === "admin") {
    throw new ApiError(403, "ADMIN_CANNOT_APPLY", "Admin accounts cannot apply as dealers.");
  }
  if (actor.role === "dealer" && actor.status === "active") {
    throw new ApiError(409, "ALREADY_APPROVED_DEALER", "Account is already an approved dealer.");
  }

  const db = adminDb();
  const userRef = db.collection("users").doc(actor.uid);
  const appRef = db.collection("dealerApplications").doc(actor.uid);
  const effectivePhone = params.phone ?? actor.phone;

  await db.runTransaction(async (tx) => {
    const appSnap = await tx.get(appRef);
    if (appSnap.exists && appSnap.data()?.state === "PENDING") {
      throw new ApiError(409, "APPLICATION_ALREADY_PENDING", "Dealer application is already pending.");
    }

    tx.update(userRef, {
      role: "dealer",
      status: "pending",
      businessName: params.businessName,
      gstNumber: params.gstNumber ?? null,
      phone: effectivePhone,
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.set(appRef, {
      uid: actor.uid,
      applicantName: actor.name,
      email: actor.email,
      phone: effectivePhone,
      businessName: params.businessName,
      gstNumber: params.gstNumber ?? null,
      state: "PENDING",
      decisionReason: null,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: appSnap.exists
        ? appSnap.data()?.createdAt ?? FieldValue.serverTimestamp()
        : FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return { uid: actor.uid, state: "PENDING" as const };
}

export async function decideDealerApplication(params: {
  admin: AuthenticatedActor;
  targetUid: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}) {
  const db = adminDb();
  const appRef = db.collection("dealerApplications").doc(params.targetUid);
  const userRef = db.collection("users").doc(params.targetUid);

  return db.runTransaction(async (tx) => {
    const [appSnap, userSnap] = await Promise.all([
      tx.get(appRef),
      tx.get(userRef),
    ]);

    if (!appSnap.exists || !userSnap.exists) {
      throw new ApiError(404, "APPLICATION_NOT_FOUND", "Dealer application not found.");
    }

    const appData = appSnap.data()!;
    const userData = userSnap.data()!;
    if (userData.role === "admin") {
      throw new ApiError(409, "CANNOT_MODIFY_ADMIN", "Cannot modify an administrator account.");
    }
    if (appData.state !== "PENDING") {
      throw new ApiError(
        409,
        "APPLICATION_ALREADY_DECIDED",
        `Dealer application is already in state ${appData.state}.`
      );
    }

    const nextUserStatus = params.decision === "APPROVED" ? "active" : "rejected";
    const reasonText =
      params.reason?.trim() ||
      (params.decision === "APPROVED"
        ? "Approved for B2B wholesale portal."
        : "Application did not meet dealer verification criteria.");

    tx.update(appRef, {
      state: params.decision,
      decisionReason: reasonText,
      reviewedBy: params.admin.uid,
      reviewedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    tx.update(userRef, {
      role: "dealer",
      status: nextUserStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const eventId = `evt_${randomUUID().slice(0, 12)}`;
    tx.set(db.collection("auditEvents").doc(eventId), {
      eventId,
      actorUid: params.admin.uid,
      targetId: params.targetUid,
      action: `dealer.${params.decision.toLowerCase()}`,
      oldState: "PENDING",
      newState: params.decision,
      reason: reasonText,
      createdAt: FieldValue.serverTimestamp(),
    });

    const jobId = `dealer-${params.targetUid}-${Date.now()}-fcm`;
    tx.set(db.collection("notificationJobs").doc(jobId), {
      jobId,
      orderId: null,
      buyerUid: params.targetUid,
      channel: "fcm",
      eventType: "DEALER_DECISION",
      title:
        params.decision === "APPROVED"
          ? "Dealer Account Approved"
          : "Dealer Application Update",
      body:
        params.decision === "APPROVED"
          ? "Your AquaPure wholesale dealer account is now active."
          : reasonText,
      status: "PENDING",
      attempts: 0,
      nextAttemptAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      uid: params.targetUid,
      state: params.decision,
      userStatus: nextUserStatus,
    };
  });
}

export async function transitionOrderStatus(params: {
  admin: AuthenticatedActor;
  orderId: string;
  nextStatus: OrderStatus;
  note?: string;
}) {
  const db = adminDb();
  const orderRef = db.collection("orders").doc(params.orderId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) {
      throw new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
    }
    const order = snap.data()!;
    const currentStatus = order.orderStatus as OrderStatus;

    if (currentStatus === params.nextStatus) {
      return { orderId: params.orderId, orderStatus: currentStatus, unchanged: true };
    }
    if (!canTransitionOrderStatus(currentStatus, params.nextStatus)) {
      throw new ApiError(
        409,
        "INVALID_ORDER_TRANSITION",
        `Cannot transition order from ${currentStatus} to ${params.nextStatus}.`
      );
    }

    tx.update(orderRef, {
      orderStatus: params.nextStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const eventId = `evt_${randomUUID().slice(0, 12)}`;
    tx.set(db.collection("auditEvents").doc(eventId), {
      eventId,
      actorUid: params.admin.uid,
      targetId: params.orderId,
      action: "order.status_updated",
      oldState: currentStatus,
      newState: params.nextStatus,
      reason: params.note ?? null,
      createdAt: FieldValue.serverTimestamp(),
    });

    const jobId = `${params.orderId}-status-${params.nextStatus}-fcm`;
    tx.set(db.collection("notificationJobs").doc(jobId), {
      jobId,
      orderId: params.orderId,
      buyerUid: order.buyerUid,
      channel: "fcm",
      eventType: "ORDER_STATUS",
      title: `Order ${params.orderId} ${params.nextStatus}`,
      body: `Your AquaPure order status updated to ${params.nextStatus}.`,
      status: "PENDING",
      attempts: 0,
      nextAttemptAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    return { orderId: params.orderId, orderStatus: params.nextStatus, unchanged: false };
  });
}

export async function createServiceBooking(params: {
  actor: AuthenticatedActor;
  serviceType: string;
  productName: string;
  preferredDate: string;
  preferredSlot: string;
  issueNotes: string;
  relatedOrderId?: string;
  address: Record<string, unknown>;
}) {
  const db = adminDb();
  const todayIso = new Date(Date.now() + 330 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  if (params.preferredDate < todayIso) {
    throw new ApiError(400, "INVALID_SERVICE_DATE", "Preferred service date cannot be in the past.");
  }

  if (params.relatedOrderId) {
    const orderSnap = await db.collection("orders").doc(params.relatedOrderId).get();
    if (!orderSnap.exists || orderSnap.data()?.buyerUid !== params.actor.uid) {
      throw new ApiError(403, "INVALID_ORDER_REFERENCE", "Referenced order does not belong to you.");
    }
  }

  const bookingId = `SRV-${todayIso.replace(/-/g, "")}-${randomUUID().slice(0, 5).toUpperCase()}`;
  await db.collection("serviceBookings").doc(bookingId).set({
    bookingId,
    buyerUid: params.actor.uid,
    buyerName: params.actor.name,
    buyerPhone: params.actor.phone,
    type: params.serviceType,
    productName: params.productName,
    relatedOrderId: params.relatedOrderId ?? null,
    preferredDate: params.preferredDate,
    preferredSlot: params.preferredSlot,
    issueNotes: params.issueNotes,
    addressSnapshot: params.address,
    state: "REQUESTED",
    customerNote: "Service request received. Technician assignment pending.",
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return { bookingId, state: "REQUESTED" as const };
}

export async function transitionServiceState(params: {
  admin: AuthenticatedActor;
  bookingId: string;
  nextState: ServiceState;
  customerNote?: string;
  adminPrivateNote?: string;
}) {
  const db = adminDb();
  const bookingRef = db.collection("serviceBookings").doc(params.bookingId);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(bookingRef);
    if (!snap.exists) {
      throw new ApiError(404, "BOOKING_NOT_FOUND", "Service booking not found.");
    }
    const booking = snap.data()!;
    const currentState = booking.state as ServiceState;

    if (
      currentState !== params.nextState &&
      !canTransitionServiceState(currentState, params.nextState)
    ) {
      throw new ApiError(
        409,
        "INVALID_SERVICE_TRANSITION",
        `Cannot transition service ticket from ${currentState} to ${params.nextState}.`
      );
    }

    const updatePayload: Record<string, unknown> = {
      state: params.nextState,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (params.customerNote !== undefined) {
      updatePayload.customerNote = params.customerNote;
    }

    tx.update(bookingRef, updatePayload);

    // Private admin notes are stored in subcollection unreadable by customers (P1-12)
    if (params.adminPrivateNote && params.adminPrivateNote.trim().length > 0) {
      const noteRef = bookingRef.collection("adminNotes").doc();
      tx.set(noteRef, {
        note: params.adminPrivateNote.trim(),
        authorUid: params.admin.uid,
        stateAtNote: params.nextState,
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    const eventId = `evt_${randomUUID().slice(0, 12)}`;
    tx.set(db.collection("auditEvents").doc(eventId), {
      eventId,
      actorUid: params.admin.uid,
      targetId: params.bookingId,
      action: "service.state_updated",
      oldState: currentState,
      newState: params.nextState,
      createdAt: FieldValue.serverTimestamp(),
    });

    return { bookingId: params.bookingId, state: params.nextState };
  });
}
