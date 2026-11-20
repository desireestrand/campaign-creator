import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const UPLOAD_ROOT = path.resolve(
  process.env.UPLOAD_DIR || path.join(process.cwd(), "storage", "uploads"),
);
const URL_PREFIX = "/uploads/";

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const CONTENT_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

function resolveInRoot(...segments) {
  const target = path.resolve(UPLOAD_ROOT, ...segments);
  return target.startsWith(UPLOAD_ROOT + path.sep) ? target : null;
}

export async function saveTenantImage(tenantId, data, ext = "png") {
  const dir = resolveInRoot(tenantId);
  if (!dir) throw new Error("Invalid tenant id");
  await fs.mkdir(dir, { recursive: true });

  const fileName = `${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, fileName), data);
  return `${URL_PREFIX}${tenantId}/${fileName}`;
}

export async function deleteUpload(url) {
  if (!url?.startsWith(URL_PREFIX)) return;
  const file = resolveInRoot(url.slice(URL_PREFIX.length));
  if (file) await fs.unlink(file).catch(() => {});
}

export async function deleteTenantUploads(tenantId) {
  const dir = resolveInRoot(tenantId);
  if (dir) await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}

export async function readUpload(segments) {
  const file = resolveInRoot(...segments);
  const ext = path
    .extname(file ?? "")
    .slice(1)
    .toLowerCase();
  const contentType = CONTENT_TYPES[ext];
  if (!file || !contentType) return null;

  try {
    return { data: await fs.readFile(file), contentType };
  } catch {
    return null;
  }
}
