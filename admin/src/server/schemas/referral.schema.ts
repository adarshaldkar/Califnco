import { z } from "zod";

export const claimReferralSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^AQUA-[A-Z0-9]{6}$/, "Referral code must match format AQUA-XXXXXX."),
});

export type ClaimReferralInput = z.infer<typeof claimReferralSchema>;
