export type UserRole = "customer" | "dealer" | "admin";
export type UserStatus = "active" | "pending" | "rejected" | "disabled";
export type DealerApplicationState = "PENDING" | "APPROVED" | "REJECTED";

export type CheckoutStatus =
  | "CREATING"
  | "PENDING"
  | "CREATE_NEEDS_RECONCILIATION"
  | "FINALIZED"
  | "EXPIRED"
  | "REQUIRES_REVIEW";

export type PaymentStatus =
  | "PENDING"
  | "AUTHORIZED"
  | "VERIFIED_CAPTURED"
  | "FAILED"
  | "REQUIRES_REVIEW";

export type OrderStatus =
  | "PLACED"
  | "PROCESSING"
  | "SHIPPED"
  | "DELIVERED"
  | "CANCELLED";

export type ServiceState =
  | "REQUESTED"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const SERVICE_TRANSITIONS: Record<ServiceState, readonly ServiceState[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function canTransitionServiceState(from: ServiceState, to: ServiceState): boolean {
  return SERVICE_TRANSITIONS[from].includes(to);
}
