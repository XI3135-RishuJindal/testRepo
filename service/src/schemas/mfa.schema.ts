import { z } from "zod";

export const MfaConfirmSchema = z.object({
  code: z.string().length(6, "MFA code must be exactly 6 digits").regex(/^\d+$/, "MFA code must be numeric"),
});

export const MfaDisableSchema = z.object({
  code: z.string().length(6, "MFA code must be exactly 6 digits").regex(/^\d+$/, "MFA code must be numeric"),
});

export type MfaConfirmInput = z.infer<typeof MfaConfirmSchema>;
export type MfaDisableInput = z.infer<typeof MfaDisableSchema>;
