import "server-only";
import type { z } from "zod";
import type {
  storageSettingsSchema,
  StorageSettingsView,
} from "@/validators/adminValidator";
import { getStorageSettings } from "@/database/settings";
import { decryptSecret, encryptSecret, keyHint } from "@/lib/ai/secrets";
import { buildS3Config, resolveS3Config, type S3Config } from "./s3Storage";

type Input = z.output<typeof storageSettingsSchema>;

export function toStoredStorageSettings(input: Input) {
  if (!input.bucket) {
    return {
      s3Bucket: null,
      s3Region: null,
      s3Endpoint: null,
      s3PublicUrl: null,
      s3AccessKeyId: null,
      s3SecretAccessKeyEncrypted: null,
    };
  }
  return {
    s3Bucket: input.bucket,
    s3Region: input.region,
    s3Endpoint: input.endpoint,
    s3PublicUrl: input.publicUrl,
    s3AccessKeyId: input.accessKeyId,
    s3SecretAccessKeyEncrypted: input.secretAccessKey
      ? encryptSecret(input.secretAccessKey)
      : undefined,
  };
}

export async function getStorageSettingsView(): Promise<StorageSettingsView> {
  const [s, active] = await Promise.all([
    getStorageSettings(),
    resolveS3Config(),
  ]);
  return {
    bucket: s.s3Bucket,
    region: s.s3Region,
    endpoint: s.s3Endpoint,
    publicUrl: s.s3PublicUrl,
    accessKeyId: s.s3AccessKeyId,
    secretHint: keyHint(s.s3SecretAccessKeyEncrypted),
    active: active?.source ?? "local",
  };
}

export async function resolveStorageTestConfig(
  input: Input,
): Promise<S3Config | null> {
  if (!input.bucket) {
    const active = await resolveS3Config();
    return active?.source === "env" ? active : null;
  }
  const stored = await getStorageSettings();
  return buildS3Config(
    {
      bucket: input.bucket,
      region: input.region,
      endpoint: input.endpoint,
      publicUrl: input.publicUrl,
      accessKeyId: input.accessKeyId,
      secretAccessKey:
        input.secretAccessKey ?? decryptSecret(stored.s3SecretAccessKeyEncrypted),
    },
    "settings",
  );
}
