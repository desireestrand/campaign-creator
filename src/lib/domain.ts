export const ROOT_DOMAIN =
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";

// Local dev hosts (localhost, lvh.me) are served over plain http by `next dev`.
const LOCAL_HOST = /^(?:[^.]+\.)*(?:localhost|lvh\.me)(?::\d+)?$/;
const PROTOCOL = LOCAL_HOST.test(ROOT_DOMAIN) ? "http" : "https";

const SPECIAL_LETTERS: Record<string, string> = { æ: "ae", ø: "o", ß: "ss" };

/** "Blå Café" → "bla-cafe": lowercase a–z, 0–9 and single hyphens. */
export function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[æøß]/g, (ch) => SPECIAL_LETTERS[ch])
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function rootUrl(path = "/") {
  return `${PROTOCOL}://${ROOT_DOMAIN}${path}`;
}

/** Workspace slug from a Host header, or null on the root domain. */
export function slugFromHost(host: string | null | undefined) {
  const suffix = `.${ROOT_DOMAIN}`;
  if (!host?.endsWith(suffix)) return null;
  return host.slice(0, -suffix.length) || null;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Returns the value if it's a valid workspace slug, otherwise null. */
export function parseWorkspaceSlug(value: unknown) {
  return typeof value === "string" &&
    value.length <= 63 &&
    SLUG_PATTERN.test(value)
    ? value
    : null;
}

export function workspaceLoginUrl(slug: string) {
  return rootUrl(`/auth/login?${new URLSearchParams({ workspace: slug })}`);
}

export function workspaceHost(slug: string) {
  return `${slug}.${ROOT_DOMAIN}`;
}

export function tenantUrl(slug: string, path = "/") {
  return `${PROTOCOL}://${slug}.${ROOT_DOMAIN}${path}`;
}
