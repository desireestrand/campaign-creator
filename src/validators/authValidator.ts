import { z } from "zod";
import { emailSchema } from "./emailValidator";
import { requiredWebAddressSchema } from "./profileValidator";

/** A workspace address (subdomain), at signup and in change requests. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Subdomänen måste vara minst 2 tecken")
  .max(63)
  .regex(
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
    "Endast små bokstäver, siffror och bindestreck",
  );

export const slugRequestSchema = z.object({ slug: slugSchema });

export const registerSchema = z.object({
  orgName: z.string().trim().min(2, "Ange ett organisationsnamn").max(100),
  subdomain: slugSchema,
  website: requiredWebAddressSchema(300, "Ange organisationens webbplats"),
  email: emailSchema,
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Ange ditt lösenord"),
});

export const adminSetupSchema = z.object({
  email: emailSchema,
});

export const verifyAdminSchema = z.object({
  token: z.string().min(1, "Ogiltig token"),
  password: z.string().min(6, "Lösenordet måste vara minst 6 tecken").max(128),
});
