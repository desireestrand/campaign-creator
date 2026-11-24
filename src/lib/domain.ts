export const ROOT_DOMAIN =
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";

const PROTOCOL = ROOT_DOMAIN.startsWith("localhost") ? "http" : "https";

const SPECIAL_LETTERS = { æ: "ae", ø: "o", ß: "ss" };

export function slugify(text) {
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

export function slugFromHost(host) {
  const suffix = `.${ROOT_DOMAIN}`;
  if (!host?.endsWith(suffix)) return null;
  return host.slice(0, -suffix.length) || null;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseWorkspaceSlug(value) {
  return typeof value === "string" &&
    value.length <= 63 &&
    SLUG_PATTERN.test(value)
    ? value
    : null;
}

export function workspaceLoginUrl(slug) {
  return rootUrl(`/auth/login?${new URLSearchParams({ workspace: slug })}`);
}

export function workspaceHost(slug) {
  return `${slug}.${ROOT_DOMAIN}`;
}

export function tenantUrl(slug, path = "/") {
  return `${PROTOCOL}://${slug}.${ROOT_DOMAIN}${path}`;
}
