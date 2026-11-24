import { z } from "zod";
import { normalizeEmail } from "@/utils/email";

export const emailSchema = z
  .email("En giltig e-postadress krävs")
  .trim()
  .max(254)
  .transform(normalizeEmail);

export type EmailInput = z.infer<typeof emailSchema>;