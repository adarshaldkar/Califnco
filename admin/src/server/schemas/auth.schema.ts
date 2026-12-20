import { z } from "zod";

export const initProfileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Phone must be 10-15 digits."),
  intendedRole: z.enum(["customer", "dealer"]).default("customer"),
  businessName: z.string().trim().min(2).max(120).optional(),
  gstNumber: z.string().trim().max(20).optional(),
});

export type InitProfileInput = z.infer<typeof initProfileSchema>;
