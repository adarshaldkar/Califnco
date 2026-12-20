import { z } from "zod";

export const deliveryAddressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Delivery"),
  recipient: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Phone must be 10-15 digits."),
  line1: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pin: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{5}$/, "Valid 6-digit Indian PIN code required."),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const createCheckoutSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(12)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/),
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(3).max(40),
        qty: z.number().int().min(1).max(1000),
      })
    )
    .min(1)
    .max(50),
  address: deliveryAddressSchema,
});

export const verifyCheckoutSchema = z.object({
  checkoutId: z.string().trim().min(8).max(80),
  razorpayOrderId: z.string().trim().min(8).max(80),
  razorpayPaymentId: z.string().trim().min(8).max(80),
  razorpaySignature: z.string().trim().min(32).max(128),
});

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type VerifyCheckoutInput = z.infer<typeof verifyCheckoutSchema>;
