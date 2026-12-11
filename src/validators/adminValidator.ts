import { z } from "zod";

export const tenantSlugActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("decline") }),
  z.object({
    action: z.literal("assign"),
    slug: z.string().trim().toLowerCase().min(1, "Ange en adress").max(63),
  }),
]);

export type TenantSlugAction = z.infer<typeof tenantSlugActionSchema>;

export const memberRoleSchema = z.object({
  role: z.literal("OWNER", { error: "Ogiltig roll" }),
});

export const MAX_PROMPT_KEYWORDS = 50;

export const promptKeywordsSchema = z.object({
  promptKeywords: z
    .array(z.string().trim().min(1).max(80, "Högst 80 tecken per nyckelord"))
    .max(MAX_PROMPT_KEYWORDS, `Högst ${MAX_PROMPT_KEYWORDS} nyckelord`)
    .transform((words) => {
      const seen = new Set<string>();
      return words.filter((w) => {
        const key = w.toLocaleLowerCase("sv");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }),
});

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const optionalUrl = optional(300).refine(
  (v) => v === null || /^https?:\/\/[^\s]+$/i.test(v),
  "Ange en fullständig adress som börjar med https://",
);

export const storageSettingsSchema = z
  .object({
    bucket: optional(63),
    region: optional(40),
    endpoint: optionalUrl,
    publicUrl: optionalUrl,
    accessKeyId: optional(128),
    secretAccessKey: optional(256),
  })
  .refine((v) => !v.bucket || (v.region && v.accessKeyId), {
    message: "Region och access key krävs när en bucket är angiven",
    path: ["region"],
  });

export type StorageSettingsInput = z.input<typeof storageSettingsSchema>;

export interface StorageSettingsView {
  bucket: string | null;
  region: string | null;
  endpoint: string | null;
  publicUrl: string | null;
  accessKeyId: string | null;
  secretHint: string | null;
  active: "settings" | "env" | "local";
}

export const publishingSettingsSchema = z.object({
  metaAppId: optional(40),
  metaAppSecret: optional(128),
  threadsAppId: optional(40),
  threadsAppSecret: optional(128),
});

export type PublishingSettingsInput = z.input<typeof publishingSettingsSchema>;

export interface PublishingAppView {
  appId: string | null;
  secretHint: string | null;
  active: "settings" | "env" | "demo"; // DEMO: "demo" = no app configured
  callbackUrl: string;
}

export interface PublishingSettingsView {
  meta: PublishingAppView;
  threads: PublishingAppView;
}

export const MAX_AI_TOKEN_LIMIT = 1_000_000_000;

export const aiTokenLimitSchema = z.object({
  limit: z
    .number({ error: "Ange ett antal tokens" })
    .int("Ange ett heltal")
    .min(0, "Gränsen kan inte vara negativ")
    .max(MAX_AI_TOKEN_LIMIT, "Gränsen är för hög")
    .nullable(),
});
