import { z } from "zod";
import { isKnownTextModel } from "@/lib/ai/models";

export const aiSettingsSchema = z.object({
  model: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || isKnownTextModel(v), "Okänd AI-modell"),
  apiKey: z
    .string()
    .trim()
    .max(300, "Nyckeln är för lång")
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || v.length >= 20, "Nyckeln ser för kort ut"),
  clearKey: z.boolean().optional().default(false),
});

export type AiSettingsInput = z.input<typeof aiSettingsSchema>;

export interface AiSettingsView {
  model: string | null;
  keyHint: string | null;
}

export const aiTestSchema = aiSettingsSchema.pick({
  model: true,
  apiKey: true,
});

export interface AiUsageView {
  periodStart: string;
  periodEnd: string;
  limit: number | null;
  hasCustomAiKey: boolean;
  platformTokens: number;
  ownKeyTokens: number;
  textTokens: number;
  imageTokens: number;
}
