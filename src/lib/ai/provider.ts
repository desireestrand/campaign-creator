import "server-only";
import type { AiConfig } from "./config";
import { createGeminiProvider } from "./gemini";

export type JsonSchema =
  | { type: "string"; enum?: readonly string[] }
  | {
      type: "object";
      properties: Record<string, JsonSchema>;
      required?: readonly string[];
    }
  | { type: "array"; items: JsonSchema };

export interface AiProvider {
  generateJson<T>(prompt: string, schema: JsonSchema): Promise<T>;
  generateImage(prompt: string): Promise<Buffer | null>;
  verify(): Promise<void>;
}

export type AiTestResult =
  | { ok: true; model: string }
  | { ok: false; message: string };

export async function testAiConfig(config: AiConfig): Promise<AiTestResult> {
  const model = config.textModels[0];
  if (!config.apiKey) {
    return { ok: false, message: "Ingen API-nyckel att testa." };
  }
  try {
    await getAiProvider(config).verify();
    return { ok: true, model };
  } catch (error) {
    const status = (error as { status?: number } | null)?.status;
    console.warn(`[ai] Key test failed (${status ?? "no status"})`);
    const message =
      status === 400 || status === 401 || status === 403
        ? "Nyckeln godkändes inte. Kontrollera att den är rätt och aktiv."
        : status === 404
          ? `Modellen ${model} finns inte eller är inte tillgänglig för nyckeln.`
          : status === 429
            ? "Nyckeln fungerar men kvoten är slut just nu."
            : "Kunde inte nå AI-tjänsten. Försök igen.";
    return { ok: false, message };
  }
}

const RETRYABLE = new Set([429, 500, 503, 504]);

export function isRetryableAiError(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  return RETRYABLE.has(status ?? 0);
}

export function getAiProvider(config: AiConfig): AiProvider {
  switch (config.provider) {
    case "GEMINI":
      return createGeminiProvider(config);
  }
}
