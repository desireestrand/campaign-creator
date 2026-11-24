import { z } from "zod";
import { emailSchema } from "./emailValidator";

export const registerSchema = z.object({
  orgName: z.string().trim().min(1, "Organisationsnamn krävs").max(120),
  email: emailSchema,
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Ange ditt lösenord").max(128),
});

export const adminSetupSchema = z.object({
  email: emailSchema,
});

export const verifyAdminSchema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Ogiltig verifieringstoken"),
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});

export const loginHandoffSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(63)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Ogiltig adress för arbetsytan"),
});
