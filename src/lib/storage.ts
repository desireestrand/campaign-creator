import "server-only";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
  resolveS3Config,
  s3DeleteKey,
  s3DeletePrefix,
  s3Get,
  s3KeyFromUrl,
  s3Put,
} from "./s3Storage";

const UPLOAD_ROOT = path.resolve(
  /*turbopackIgnore: true*/
  process.env.UPLOAD_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "storage", "uploads"),
);
const URL_PREFIX = "/uploads/";

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
} as const;

/** Photo formats only: campaign images are published to Meta and used in emails, which need raster images. */
export const RASTER_IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type ImageExt = (typeof IMAGE_TYPES)[keyof typeof IMAGE_TYPES];

const CONTENT_TYPES: Record<ImageExt, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

interface StoredFile {
  data: Buffer;
  contentType: string;
}

function resolveInRoot(...segments: string[]) {
  const target = path.resolve(UPLOAD_ROOT, ...segments);
  return target.startsWith(UPLOAD_ROOT + path.sep) ? target : null;
}

export async function saveTenantImage(
  tenantId: string,
  data: Buffer,
  ext: ImageExt = "png",
): Promise<string> {
  const fileName = `${crypto.randomUUID()}.${ext}`;

  const s3 = await resolveS3Config();
  if (s3) {
    return s3Put(s3, `${tenantId}/${fileName}`, data, CONTENT_TYPES[ext]);
  }

  const dir = resolveInRoot(tenantId);
  if (!dir) throw new Error("Invalid tenant id");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(/*turbopackIgnore: true*/ dir, fileName), data);
  return `${URL_PREFIX}${tenantId}/${fileName}`;
}

export async function deleteUpload(url: string | null | undefined) {
  if (!url) return;
  if (url.startsWith(URL_PREFIX)) {
    const file = resolveInRoot(url.slice(URL_PREFIX.length));
    if (file) await fs.unlink(file).catch(() => {});
    return;
  }
  const s3 = await resolveS3Config();
  const key = s3 && s3KeyFromUrl(s3, url);
  if (s3 && key) {
    await s3DeleteKey(s3, key).catch((error) =>
      console.warn("[storage] S3 delete failed:", error),
    );
  }
}

export async function deleteTenantUploads(tenantId: string) {
  const dir = resolveInRoot(tenantId);
  if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});

  const s3 = await resolveS3Config();
  if (s3) {
    await s3DeletePrefix(s3, `${tenantId}/`).catch((error) =>
      console.warn("[storage] S3 cleanup failed:", error),
    );
  }
}

export async function readUpload(
  segments: string[],
): Promise<StoredFile | null> {
  const file = resolveInRoot(...segments);
  const ext = path
    .extname(file ?? "")
    .slice(1)
    .toLowerCase();
  const contentType = Object.hasOwn(CONTENT_TYPES, ext)
    ? CONTENT_TYPES[ext as ImageExt]
    : undefined;
  if (!file || !contentType) return null;

  try {
    return { data: await fs.readFile(file), contentType };
  } catch {
    return null;
  }
}

export async function readImage(
  url: string | null | undefined,
): Promise<StoredFile | null> {
  if (!url) return null;
  if (url.startsWith(URL_PREFIX)) {
    return readUpload(url.slice(URL_PREFIX.length).split("/"));
  }
  const s3 = await resolveS3Config();
  const key = s3 && s3KeyFromUrl(s3, url);
  if (!s3 || !key) return null;
  return s3Get(s3, key).catch((error) => {
    console.warn("[storage] S3 read failed:", error);
    return null;
  });
}
