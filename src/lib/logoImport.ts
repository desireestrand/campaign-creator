import "server-only";

import { safeFetch } from "@/lib/safeFetch";
import { saveTenantImage, type ImageExt } from "@/lib/storage";

const MAX_LOGO_BYTES = 5 * 1024 * 1024;
const SVG_DATA_PREFIX = "data:image/svg+xml,";

function extFromContentType(contentType: string): ImageExt | null {
  const ct = contentType.toLowerCase();
  if (ct.includes("svg")) return "svg";
  if (ct.includes("png")) return "png";
  if (ct.includes("webp")) return "webp";
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg";
  return null;
}

export async function downloadLogo(
  tenantId: string,
  url: string,
  signal?: AbortSignal,
): Promise<string | null> {
  if (url.startsWith(SVG_DATA_PREFIX)) {
    const buffer = Buffer.from(
      decodeURIComponent(url.slice(SVG_DATA_PREFIX.length)),
      "utf-8",
    );
    return buffer.byteLength > 0 && buffer.byteLength <= MAX_LOGO_BYTES
      ? saveTenantImage(tenantId, buffer, "svg")
      : null;
  }

  if (!/^https?:\/\//i.test(url)) return null;

  const res = await safeFetch(url, {
    signal,
    headers: { Accept: "image/png,image/jpeg,image/webp,image/svg+xml,*/*" },
  });
  if (!res.ok) return null;
  const ext = extFromContentType(res.headers.get("content-type") ?? "");
  if (!ext) return null;
  const buffer = Buffer.from(await res.arrayBuffer());
  return buffer.byteLength > 0 && buffer.byteLength <= MAX_LOGO_BYTES
    ? saveTenantImage(tenantId, buffer, ext)
    : null;
}
