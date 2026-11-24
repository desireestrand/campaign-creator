import { z } from "zod";
import { emailSchema } from "./emailValidator";

export const createInviteSchema = z.object({
  email: emailSchema,
});

export const acceptInviteSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{48}$/, "Ogiltig inbjudningstoken"),
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});
