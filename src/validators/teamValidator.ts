import { z } from "zod";
import { emailSchema } from "./emailValidator";

export const createInviteSchema = z.object({
  email: emailSchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Ogiltig inbjudningstoken"),
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});

export type CreateInviteInput = z.infer<typeof createInviteSchema>;
export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;