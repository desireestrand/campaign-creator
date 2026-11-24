import "server-only";
import type { z } from "zod";
import type { aiSettingsSchema, AiSettingsView } from "@/validators/aiValidator";
import { encryptSecret, keyHint } from "./secrets";

export function toStoredAiSettings(input: z.output<typeof aiSettingsSchema>) {
  return {
    aiModel: input.model,
    aiApiKeyEncrypted: input.apiKey
      ? encryptSecret(input.apiKey)
      : input.clearKey
        ? null
        : undefined,
  };
}

export function toAiSettingsView(stored: {
  aiModel: string | null;
  aiApiKeyEncrypted: string | null;
}): AiSettingsView {
  return { model: stored.aiModel, keyHint: keyHint(stored.aiApiKeyEncrypted) };
}
