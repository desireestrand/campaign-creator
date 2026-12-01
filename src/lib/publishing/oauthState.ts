import "server-only";
import { z } from "zod";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import type { Provider } from "./channels";

const STATE_TTL_MS = 10 * 60 * 1000;

const stateSchema = z.object({
  provider: z.enum(["meta", "threads"]),
  tenantId: z.string(),
  slug: z.string().min(1),
  userId: z.string(),
  exp: z.number(),
});

export type OAuthState = z.infer<typeof stateSchema>;

/**
 * The OAuth `state` parameter: encrypted and authenticated (AES-GCM), so the
 * callback can trust which workspace and user started the flow.
 */
export function createOAuthState(
  data: Omit<OAuthState, "exp">,
): string {
  const json = JSON.stringify({ ...data, exp: Date.now() + STATE_TTL_MS });
  return Buffer.from(encryptSecret(json)).toString("base64url");
}

export function readOAuthState(
  value: string | null,
  provider: Provider,
): OAuthState | null {
  if (!value) return null;
  const json = decryptSecret(Buffer.from(value, "base64url").toString());
  if (!json) return null;
  try {
    const state = stateSchema.parse(JSON.parse(json));
    return state.provider === provider && state.exp > Date.now() ? state : null;
  } catch {
    return null;
  }
}
