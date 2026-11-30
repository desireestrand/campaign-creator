import "server-only";

import { z } from "zod";
import type { AiConfig } from "./config";
import { getAiProvider, type JsonSchema } from "./provider";
import type { PageTextContext } from "@/lib/graphicalProfile/types";
import { cleanHandle, type Handles } from "@/validators/profileValidator";

export interface SynthesizedBrandProfile {
  brandDescription: string;
  targetAudience: string;
  toneOfVoice: string;
  forbiddenWords: string[];
  preferredCtaStyle: string;
  senderEmail: string;
  handles: Handles;
}

const handle = z
  .string()
  .transform(cleanHandle)
  .pipe(z.string().max(60))
  .catch("");

const aiBrandResponseSchema = z.object({
  brandDescription: z.string().max(1500).catch(""),
  targetAudience: z.string().max(1000).catch(""),
  toneOfVoice: z.string().max(200).catch(""),
  forbiddenWords: z.array(z.string().max(60)).max(15).catch([]),
  preferredCtaStyle: z.string().max(300).catch(""),
  senderEmail: z.string().max(200).catch(""),
  handles: z
    .object({
      instagram: handle,
      facebook: handle,
      threads: handle,
      linkedin: handle,
      tiktok: handle,
      youtube: handle,
    })
    .catch({
      instagram: "",
      facebook: "",
      threads: "",
      linkedin: "",
      tiktok: "",
      youtube: "",
    }),
});

const RESPONSE_SCHEMA: JsonSchema = {
  type: "object",
  properties: {
    brandDescription: { type: "string" },
    targetAudience: { type: "string" },
    toneOfVoice: { type: "string" },
    forbiddenWords: { type: "array", items: { type: "string" } },
    preferredCtaStyle: { type: "string" },
    senderEmail: { type: "string" },
    handles: {
      type: "object",
      properties: {
        instagram: { type: "string" },
        facebook: { type: "string" },
        threads: { type: "string" },
        linkedin: { type: "string" },
        tiktok: { type: "string" },
        youtube: { type: "string" },
      },
    },
  },
  required: [
    "brandDescription",
    "targetAudience",
    "toneOfVoice",
    "forbiddenWords",
    "preferredCtaStyle",
    "senderEmail",
    "handles",
  ],
};

export async function synthesizeBrandProfile(
  input: {
    brandName: string;
    websiteUrl?: string | null;
    pageText?: PageTextContext | null;
  },
  aiConfig: AiConfig,
): Promise<SynthesizedBrandProfile> {
  const sections: string[] = [`Varumärkesnamn: ${input.brandName}`];
  if (input.websiteUrl) {
    sections.push(`Webbplats: ${input.websiteUrl}`);
  }
  const page = input.pageText;
  if (page) {
    if (page.title) sections.push(`Sidtitel: ${page.title}`);
    if (page.metaDescription) {
      sections.push(`Metabeskrivning: ${page.metaDescription}`);
    }
    if (page.headings.length > 0) {
      sections.push(`Rubriker: ${page.headings.join(" | ")}`);
    }
    if (page.socialLinks.length > 0) {
      sections.push(`Hittade sociala länkar: ${page.socialLinks.join(", ")}`);
    }
    if (page.bodyExcerpt) {
      sections.push(`Textutdrag från webbplats:\n${page.bodyExcerpt}`);
    }
  }

  const prompt = [
    "Analysera underlaget nedan och extrahera en strukturerad varumärkesprofil på svenska för en marknadsföringsplattform.",
    "Regler:",
    "- Skriv konkret, naturligt och utan floskler på svenska.",
    "- brandDescription: 2–3 meningar om vad företaget erbjuder, styrkor och positionering.",
    "- targetAudience: Vem erbjudandet riktar sig till.",
    "- toneOfVoice: Kort beskrivning av tonaliteten (t.ex. 'Varm, kunnig och personlig').",
    "- forbiddenWords: 3–6 ord eller uttryck som krockar med varumärkets tonalitet och bör undvikas.",
    "- preferredCtaStyle: Hur uppmaningar/CTA-knappar bör formuleras.",
    "- senderEmail: Avsändaradress om den framgår på sidan, annars tom sträng.",
    "- handles: Extrahera användarnamn (utan @ eller full URL) för instagram, facebook, threads, linkedin, tiktok och youtube om länkarna finns i underlaget.",
    "",
    sections.join("\n\n"),
  ].join("\n");

  const raw = await getAiProvider(aiConfig).generateJson<unknown>(
    prompt,
    RESPONSE_SCHEMA,
  );
  return aiBrandResponseSchema.parse(raw ?? {});
}
