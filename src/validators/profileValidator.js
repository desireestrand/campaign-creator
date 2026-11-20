import { z } from "zod";

export const HANDLE_PLATFORMS = [
  "instagram",
  "facebook",
  "linkedin",
  "tiktok",
  "x",
];

export const MAX_BRAND_COLORS = 6;

const handleSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@+/, ""))
  .pipe(
    z
      .string()
      .max(60)
      .regex(
        /^[A-Za-z0-9._-]*$/,
        "Handtag får bara innehålla bokstäver, siffror, punkt, bindestreck och understreck",
      ),
  )
  .transform((v) => v || null);

export const websiteSchema = z
  .string()
  .trim()
  .max(200)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine((v) => {
    if (!v) return true;
    try {
      return new URL(v).hostname.includes(".");
    } catch {
      return false;
    }
  }, "Ange en giltig webbadress, t.ex. acme.se")
  .transform((v) => v || null);

const senderEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .refine(
    (v) => !v || z.email().safeParse(v).success,
    "Ange en giltig e-postadress, t.ex. hej@acme.se",
  )
  .transform((v) => v || null);

export const forbiddenWordsSchema = z
  .array(z.string().trim().min(1).max(80))
  .max(30, "Högst 30 ord att undvika")
  .transform((words) => [...new Set(words.map((word) => word.toLowerCase()))]);

export const workspaceProfileSchema = z.object({
  website: websiteSchema,
  senderEmail: senderEmailSchema,
  handles: z.object(
    Object.fromEntries(HANDLE_PLATFORMS.map((p) => [p, handleSchema])),
  ),
  brandColors: z
    .array(
      z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/, "Färger anges som hex, t.ex. #E11D48")
        .transform((c) => c.toUpperCase()),
    )
    .max(MAX_BRAND_COLORS, `Högst ${MAX_BRAND_COLORS} färger`),
  brandDescription: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => v || null),
  targetAudience: z
    .string()
    .trim()
    .max(1000)
    .transform((v) => v || null),
  toneOfVoice: z
    .string()
    .trim()
    .max(200)
    .transform((v) => v || null),
  forbiddenWords: forbiddenWordsSchema,
  preferredCtaStyle: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null),
});
