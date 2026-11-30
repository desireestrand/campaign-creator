import "server-only";
import { prisma } from "./prisma";

const GLOBAL_ID = "global";

export async function getAppSettings() {
  const settings = await prisma.appSettings.findUnique({
    where: { id: GLOBAL_ID },
    select: { promptKeywords: true },
  });
  return { promptKeywords: settings?.promptKeywords ?? [] };
}

export async function updatePromptKeywords(promptKeywords: string[]) {
  const settings = await prisma.appSettings.upsert({
    where: { id: GLOBAL_ID },
    create: { id: GLOBAL_ID, promptKeywords },
    update: { promptKeywords },
    select: { promptKeywords: true },
  });
  return settings;
}

export async function getPlatformAiSettings() {
  const settings = await prisma.appSettings.findUnique({
    where: { id: GLOBAL_ID },
    select: { aiModel: true, aiApiKeyEncrypted: true },
  });
  return {
    aiModel: settings?.aiModel ?? null,
    aiApiKeyEncrypted: settings?.aiApiKeyEncrypted ?? null,
  };
}

export async function updatePlatformAiSettings(data: {
  aiModel: string | null;
  aiApiKeyEncrypted?: string | null;
}) {
  await prisma.appSettings.upsert({
    where: { id: GLOBAL_ID },
    create: { id: GLOBAL_ID, ...data },
    update: data,
  });
}

const storageSelect = {
  s3Bucket: true,
  s3Region: true,
  s3Endpoint: true,
  s3PublicUrl: true,
  s3AccessKeyId: true,
  s3SecretAccessKeyEncrypted: true,
} as const;

export async function getStorageSettings() {
  const settings = await prisma.appSettings.findUnique({
    where: { id: GLOBAL_ID },
    select: storageSelect,
  });
  return {
    s3Bucket: settings?.s3Bucket ?? null,
    s3Region: settings?.s3Region ?? null,
    s3Endpoint: settings?.s3Endpoint ?? null,
    s3PublicUrl: settings?.s3PublicUrl ?? null,
    s3AccessKeyId: settings?.s3AccessKeyId ?? null,
    s3SecretAccessKeyEncrypted: settings?.s3SecretAccessKeyEncrypted ?? null,
  };
}

export async function updateStorageSettings(data: {
  s3Bucket: string | null;
  s3Region: string | null;
  s3Endpoint: string | null;
  s3PublicUrl: string | null;
  s3AccessKeyId: string | null;
  s3SecretAccessKeyEncrypted?: string | null;
}) {
  await prisma.appSettings.upsert({
    where: { id: GLOBAL_ID },
    create: { id: GLOBAL_ID, ...data },
    update: data,
  });
}

const publishingSelect = {
  metaAppId: true,
  metaAppSecretEncrypted: true,
  threadsAppId: true,
  threadsAppSecretEncrypted: true,
} as const;

export async function getPublishingSettings() {
  const settings = await prisma.appSettings.findUnique({
    where: { id: GLOBAL_ID },
    select: publishingSelect,
  });
  return {
    metaAppId: settings?.metaAppId ?? null,
    metaAppSecretEncrypted: settings?.metaAppSecretEncrypted ?? null,
    threadsAppId: settings?.threadsAppId ?? null,
    threadsAppSecretEncrypted: settings?.threadsAppSecretEncrypted ?? null,
  };
}

export async function updatePublishingSettings(data: {
  metaAppId: string | null;
  metaAppSecretEncrypted?: string | null;
  threadsAppId: string | null;
  threadsAppSecretEncrypted?: string | null;
}) {
  await prisma.appSettings.upsert({
    where: { id: GLOBAL_ID },
    create: { id: GLOBAL_ID, ...data },
    update: data,
  });
}
