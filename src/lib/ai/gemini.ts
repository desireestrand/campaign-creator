import "server-only";
import {
  GoogleGenAI,
  Type,
  type GenerateContentResponse,
  type Schema,
} from "@google/genai";
import type { AiUsageKind } from "@prisma/client";
import { recordAiUsage } from "@/database/aiUsage";
import type { AiConfig } from "./config";
import { isRetryableAiError, type AiProvider, type JsonSchema } from "./provider";

const IMAGE_MODELS = [
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
];
const ATTEMPTS_PER_MODEL = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const TYPE = { string: Type.STRING, object: Type.OBJECT, array: Type.ARRAY };

function toGeminiSchema(schema: JsonSchema): Schema {
  switch (schema.type) {
    case "string":
      return { type: TYPE.string, ...(schema.enum && { enum: [...schema.enum] }) };
    case "array":
      return { type: TYPE.array, items: toGeminiSchema(schema.items) };
    case "object":
      return {
        type: TYPE.object,
        properties: Object.fromEntries(
          Object.entries(schema.properties).map(([k, v]) => [k, toGeminiSchema(v)]),
        ),
        ...(schema.required && { required: [...schema.required] }),
      };
  }
}

export function createGeminiProvider(config: AiConfig): AiProvider {
  const client = (apiKey: string | undefined) =>
    new GoogleGenAI({ apiKey, httpOptions: { timeout: 90_000 } });
  const ai = client(config.apiKey);
  const imageAi =
    config.imageApiKey === config.apiKey ? ai : client(config.imageApiKey);

  async function track(
    kind: AiUsageKind,
    model: string,
    response: GenerateContentResponse,
  ) {
    const tokens = response.usageMetadata?.totalTokenCount ?? 0;
    if (!config.tenantId || tokens <= 0) return;
    try {
      await recordAiUsage({
        tenantId: config.tenantId,
        kind,
        model,
        tokens,
        ownKey: config.keySource === "workspace",
      });
    } catch (err) {
      console.error("[ai] Could not record usage:", err);
    }
  }

  return {
    async verify() {
      await ai.models.get({ model: config.textModels[0] });
    },

    async generateJson<T>(prompt: string, schema: JsonSchema): Promise<T> {
      const responseSchema = toGeminiSchema(schema);
      let lastError: unknown;

      for (const model of config.textModels) {
        for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
          try {
            const response = await ai.models.generateContent({
              model,
              contents: prompt,
              config: { responseMimeType: "application/json", responseSchema },
            });
            await track("TEXT", model, response);
            if (response.text) return JSON.parse(response.text) as T;
          } catch (err) {
            lastError = err;
            console.warn(`[ai] Model ${model} failed (attempt ${attempt})`, err);
            if (!isRetryableAiError(err) || attempt === ATTEMPTS_PER_MODEL) break;
            await sleep(2000 * attempt);
          }
        }
      }

      throw lastError ?? new Error("All Gemini text models failed");
    },

    async generateImage(prompt: string): Promise<Buffer | null> {
      for (const model of IMAGE_MODELS) {
        try {
          const response = await imageAi.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseModalities: ["IMAGE"],
              imageConfig: { aspectRatio: "1:1" },
            },
          });
          await track("IMAGE", model, response);
          const parts = response.candidates?.[0]?.content?.parts ?? [];
          const data = parts.find((p) => p.inlineData?.data)?.inlineData?.data;
          if (data) return Buffer.from(data, "base64");
        } catch (err) {
          console.warn(
            `[ai] Gemini image model ${model} unavailable (${(err as { status?: number })?.status ?? "err"}), falling back...`,
          );
        }
      }
      return null;
    },
  };
}
