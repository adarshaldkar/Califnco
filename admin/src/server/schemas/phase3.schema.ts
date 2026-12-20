import { z } from "zod";
import { deliveryAddressSchema } from "./checkout.schema";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Phone must be 10-15 digits."),
});

export const dealerApplySchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  gstNumber: z.string().trim().max(20).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Phone must be 10-15 digits.")
    .optional(),
});

export const dealerDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reason: z.string().trim().max(300).optional(),
});

export const adminOrderStatusSchema = z.object({
  orderStatus: z.enum([
    "PLACED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
  ]),
  note: z.string().trim().max(300).optional(),
});

export const createServiceBookingSchema = z.object({
  serviceType: z.enum([
    "Installation",
    "RO Filter Replacement",
    "Annual Maintenance",
    "Repair",
  ]),
  productName: z.string().trim().min(2).max(120),
  preferredDate: z
    .string()
    .trim()
    .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "Date must be YYYY-MM-DD."),
  preferredSlot: z.string().trim().min(3).max(60),
  issueNotes: z.string().trim().min(5).max(500),
  relatedOrderId: z.string().trim().max(80).optional(),
  address: deliveryAddressSchema,
});

export const adminServiceStatusSchema = z.object({
  state: z.enum([
    "REQUESTED",
    "CONFIRMED",
    "IN_PROGRESS",
    "COMPLETED",
    "CANCELLED",
  ]),
  customerNote: z.string().trim().max(300).optional(),
  adminPrivateNote: z.string().trim().max(500).optional(),
});
