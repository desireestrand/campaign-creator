import "server-only";
import { getPlatformAiSettings } from "@/database/settings";
import { getTenantAiSettings } from "@/database/tenants";
import { decryptSecret } from "./secrets";
import { DEFAULT_TEXT_MODELS, type AiProviderId } from "./models";

export interface AiConfig {
  provider: AiProviderId;
  /** Key for text generation. */
  apiKey: string | undefined;
  /** Key for image generation (Gemini can use a separate key for images). */
  imageApiKey: string | undefined;
  textModels: string[];
  keySource: "workspace" | "platform" | "env";
}

/**
 * Server keys from the environment. A key saved in admin or workspace settings
 * covers both text and images; the environment can split them. Without
 * GEMINI_IMAGE_API_KEY, images use the text key.
 */
const ENV_TEXT_KEY = process.env.GEMINI_TEXT_API_KEY || undefined;
const ENV_IMAGE_KEY = process.env.GEMINI_IMAGE_API_KEY || ENV_TEXT_KEY;

const withFallbacks = (model: string | null | undefined) =>
  model
    ? [model, ...DEFAULT_TEXT_MODELS.filter((m) => m !== model)]
    : [...DEFAULT_TEXT_MODELS];

export async function resolveAiConfig(tenantId: string): Promise<AiConfig> {
  const [tenant, platform] = await Promise.all([
    getTenantAiSettings(tenantId),
    getPlatformAiSettings(),
  ]);

  const tenantKey = decryptSecret(tenant?.aiApiKeyEncrypted);
  const platformKey = decryptSecret(platform.aiApiKeyEncrypted);

  const savedKey = tenantKey ?? platformKey;
  return {
    provider: "GEMINI",
    apiKey: savedKey ?? ENV_TEXT_KEY,
    imageApiKey: savedKey ?? ENV_IMAGE_KEY,
    textModels: withFallbacks(tenant?.aiModel ?? platform.aiModel),
    keySource: tenantKey ? "workspace" : platformKey ? "platform" : "env",
  };
}

export interface AiConfigOverrides {
  apiKey?: string | null;
  model?: string | null;
}

export async function resolveWorkspaceTestConfig(
  tenantId: string,
  overrides: AiConfigOverrides,
): Promise<AiConfig> {
  const base = await resolveAiConfig(tenantId);
  return applyOverrides(base, overrides, "workspace");
}

export async function resolvePlatformTestConfig(
  overrides: AiConfigOverrides,
): Promise<AiConfig> {
  const platform = await getPlatformAiSettings();
  const platformKey = decryptSecret(platform.aiApiKeyEncrypted);
  const base: AiConfig = {
    provider: "GEMINI",
    apiKey: platformKey ?? ENV_TEXT_KEY,
    imageApiKey: platformKey ?? ENV_IMAGE_KEY,
    textModels: withFallbacks(platform.aiModel),
    keySource: platformKey ? "platform" : "env",
  };
  return applyOverrides(base, overrides, "platform");
}

function applyOverrides(
  base: AiConfig,
  { apiKey, model }: AiConfigOverrides,
  source: AiConfig["keySource"],
): AiConfig {
  return {
    ...base,
    ...(apiKey && { apiKey, imageApiKey: apiKey, keySource: source }),
    ...(model && { textModels: withFallbacks(model) }),
  };
}
