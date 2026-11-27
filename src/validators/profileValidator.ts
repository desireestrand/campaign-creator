import { z } from "zod";
import type { Platform } from "@prisma/client";
import { PLATFORMS } from "@/lib/campaignOptions";

export const HANDLE_PLATFORMS = [
  "instagram",
  "facebook",
  "linkedin",
  "tiktok",
  "x",
] as const;

export type HandlePlatform = (typeof HANDLE_PLATFORMS)[number];

const storedHandlesSchema = z.partialRecord(
  z.enum(HANDLE_PLATFORMS),
  z.string().nullable(),
);

export type Handles = z.infer<typeof storedHandlesSchema>;

export function parseHandles(value: unknown): Handles {
  const result = storedHandlesSchema.safeParse(value);
  return result.success ? result.data : {};
}

export const MAX_BRAND_COLORS = 6;

export const BRAND_DESCRIPTION_MAX = 5000;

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

export const webAddressSchema = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Adressen är för lång")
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

export const websiteSchema = webAddressSchema(200);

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
    .max(BRAND_DESCRIPTION_MAX, `Högst ${BRAND_DESCRIPTION_MAX} tecken`)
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
  platforms: z
    .array(z.enum(PLATFORMS as [Platform, ...Platform[]]))
    .min(1, "Välj minst en kanal")
    .transform((ps) => [...new Set(ps)]),
});

export type WorkspaceProfileInput = z.input<typeof workspaceProfileSchema>;
export type WorkspaceProfile = z.output<typeof workspaceProfileSchema>;
