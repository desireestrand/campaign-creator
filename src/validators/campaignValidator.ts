import { z } from "zod";
import { AWARENESS_IDS, CAMPAIGN_PROMPT_MAX } from "@/lib/campaignOptions";
import { webAddressSchema } from "./profileValidator";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

export const campaignCreateSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, "Beskriv kampanjen")
    .max(CAMPAIGN_PROMPT_MAX, `Högst ${CAMPAIGN_PROMPT_MAX} tecken`),
  awareness: z.enum(AWARENESS_IDS).default("COLD"),
  imageStyle: optionalText(200),
  ctaLink: webAddressSchema(300)
    .optional()
    .transform((v) => v ?? null),
});

export const variantSchema = z.enum(["A", "B"]);

const postVersionSchema = z.object({
  headline: z.string().max(150).optional().nullable(),
  preheader: z.string().max(200).optional().nullable(),
  description: z.string().max(200).optional().nullable(),
  bodyText: z.string().min(1, "Inläggstext krävs").max(5000),
  hashtags: z.string().max(2000).optional().nullable(),
  cta: z.string().max(100).optional().nullable(),
});

export const postSaveSchema = z
  .object({
    link: z.string().trim().max(300).optional().nullable(),
    textVariant: variantSchema,
    imageVariant: variantSchema,
    versions: z.object({
      A: postVersionSchema,
      B: postVersionSchema.optional(),
    }),
  })
  .refine((v) => v.textVariant === "A" || v.versions.B, {
    message: "Text B saknas",
    path: ["textVariant"],
  });

const rewriteText = z.string().max(5000).optional().nullable();

export const postRewriteSchema = z
  .object({
    mode: z.enum(["shorter", "salesy", "hook", "custom"]),
    instruction: z.string().trim().max(300).optional(),
    current: z
      .object({
        headline: rewriteText,
        preheader: rewriteText,
        description: rewriteText,
        bodyText: rewriteText,
        hashtags: rewriteText,
        cta: rewriteText,
        link: rewriteText,
      })
      .optional(),
  })
  .refine((v) => v.mode !== "custom" || v.instruction, {
    message: "Skriv en instruktion",
    path: ["instruction"],
  });

export const regenerateImageSchema = z.object({
  prompt: z.string().trim().max(1000).optional(),
  slot: variantSchema.default("B"),
});

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type PostSaveInput = z.input<typeof postSaveSchema>;

export const publishSchema = z.object({
  platform: z.enum(["INSTAGRAM", "FACEBOOK", "THREADS"]),
});
