import { z } from "zod";
import { forbiddenWordsSchema } from "./profileValidator";

export const campaignCreateSchema = z.object({
  orgName: z.string().trim().min(1, "Organisationsnamn krävs").max(120),
  description: z.string().trim().min(1, "Kampanjbeskrivning krävs").max(5000),
  targetGroup: z.string().trim().min(1, "Målgrupp krävs").max(200),
  goal: z.string().trim().max(200).optional(),
  tonality: z.string().trim().max(200).optional(),
  framework: z.string().max(64).optional(),
  awareness: z.string().max(64).optional(),
  imageStyle: z.string().trim().max(200).optional(),
  brandDescription: z.string().trim().max(2000).optional(),
  forbiddenWords: forbiddenWordsSchema.optional(),
  preferredCtaStyle: z.string().trim().max(300).optional(),
});

export const postUpdateSchema = z.object({
  headline: z.string().max(150).optional().nullable(),
  preheader: z.string().max(200).optional().nullable(),
  bodyText: z.string().min(1, "Inläggstext krävs").max(5000).optional(),
  hashtags: z.string().max(2000).optional().nullable(),
  cta: z.string().max(100).optional().nullable(),
  link: z.string().trim().max(300).optional().nullable(),
  editorState: z.record(z.string(), z.any()).optional().nullable(),
  exportedImageDataUrl: z.string().optional(),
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
});

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
