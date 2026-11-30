import "server-only";
import type { z } from "zod";
import type {
  PublishingAppView,
  PublishingSettingsView,
  publishingSettingsSchema,
} from "@/validators/adminValidator";
import { getPublishingSettings } from "@/database/settings";
import { decryptSecret, encryptSecret, keyHint } from "@/lib/ai/secrets";
import { rootUrl } from "@/lib/domain";
import { callbackPath, type Provider } from "./channels";

export const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v23.0";

export interface AppCredentials {
  appId: string;
  appSecret: string;
  redirectUri: string;
  source: "settings" | "env";
}

const ENV_KEYS: Record<Provider, { id: string; secret: string }> = {
  meta: { id: "META_APP_ID", secret: "META_APP_SECRET" },
  threads: { id: "THREADS_APP_ID", secret: "THREADS_APP_SECRET" },
};

type Stored = Awaited<ReturnType<typeof getPublishingSettings>>;

function storedFor(s: Stored, provider: Provider) {
  return provider === "meta"
    ? { appId: s.metaAppId, secretEncrypted: s.metaAppSecretEncrypted }
    : { appId: s.threadsAppId, secretEncrypted: s.threadsAppSecretEncrypted };
}

/**
 * The app credentials for a provider: admin settings first, then .env.
 * Null means demo mode: connecting and publishing are simulated.
 */
export async function resolveAppCredentials(
  provider: Provider,
): Promise<AppCredentials | null> {
  const redirectUri = rootUrl(callbackPath(provider));
  const stored = storedFor(await getPublishingSettings(), provider);
  if (stored.appId) {
    const appSecret = decryptSecret(stored.secretEncrypted);
    return appSecret
      ? { appId: stored.appId, appSecret, redirectUri, source: "settings" }
      : null;
  }
  const env = ENV_KEYS[provider];
  const appId = process.env[env.id];
  const appSecret = process.env[env.secret];
  return appId && appSecret
    ? { appId, appSecret, redirectUri, source: "env" }
    : null;
}

export function toStoredPublishingSettings(
  input: z.output<typeof publishingSettingsSchema>,
) {
  const secret = (appId: string | null, value: string | null) =>
    !appId ? null : value ? encryptSecret(value) : undefined;
  return {
    metaAppId: input.metaAppId,
    metaAppSecretEncrypted: secret(input.metaAppId, input.metaAppSecret),
    threadsAppId: input.threadsAppId,
    threadsAppSecretEncrypted: secret(input.threadsAppId, input.threadsAppSecret),
  };
}

export async function getPublishingSettingsView(): Promise<PublishingSettingsView> {
  const stored = await getPublishingSettings();
  const view = async (provider: Provider): Promise<PublishingAppView> => {
    const { appId, secretEncrypted } = storedFor(stored, provider);
    const active = await resolveAppCredentials(provider);
    return {
      appId,
      secretHint: keyHint(secretEncrypted),
      active: active?.source ?? "demo",
      callbackUrl: rootUrl(callbackPath(provider)),
    };
  };
  const [meta, threads] = await Promise.all([view("meta"), view("threads")]);
  return { meta, threads };
}
