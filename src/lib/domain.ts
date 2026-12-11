export const ROOT_DOMAIN =
  process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";

const LOCAL_HOST = /^(?:[^.]+\.)*(?:localhost|lvh\.me)(?::\d+)?$/;
const PROTOCOL = LOCAL_HOST.test(ROOT_DOMAIN) ? "http" : "https";

const SPECIAL_LETTERS: Record<string, string> = { æ: "ae", ø: "o", ß: "ss" };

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

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

type TenantRouting = "path" | "subdomain";

export const TENANT_ROUTING: TenantRouting =
  process.env.NEXT_PUBLIC_TENANT_ROUTING === "subdomain" ? "subdomain" : "path";

const BY_SUBDOMAIN = TENANT_ROUTING === "subdomain";

export const WORKSPACE_PREFIX = "/w";
export const WORKSPACE_COOKIE = "floda-workspace";

const TENANT_PATHS = [
  "/campaigns",
  "/performance",
  "/calendar",
  "/editor",
  "/settings",
  "/profile",
  "/team",
  "/onboarding",
  "/invite",
  "/login",
];

export function isTenantPath(pathname: string) {
  return TENANT_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

const PREFIXED_PATH = new RegExp(`^${WORKSPACE_PREFIX}/([^/]+)(/.*)?$`);

export function splitWorkspacePath(pathname: string) {
  const match = pathname.match(PREFIXED_PATH);
  const slug = match && parseWorkspaceSlug(match[1]);
  return slug ? { slug, rest: match[2] ?? "" } : null;
}

export function slugFromHost(host: string | null | undefined) {
  const suffix = `.${ROOT_DOMAIN}`;
  if (!host?.endsWith(suffix)) return null;
  return parseWorkspaceSlug(host.slice(0, -suffix.length));
}

export function stripWorkspacePrefix(pathname: string) {
  if (BY_SUBDOMAIN) return pathname;
  return splitWorkspacePath(pathname)?.rest || pathname;
}

export const SLUG_INPUT_AFFIX = BY_SUBDOMAIN
  ? { before: "", after: `.${ROOT_DOMAIN}` }
  : { before: `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/`, after: "" };

export function workspaceHost(slug: string) {
  return BY_SUBDOMAIN
    ? `${slug}.${ROOT_DOMAIN}`
    : `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/${slug}`;
}

export function tenantUrl(slug: string, path = "/") {
  return BY_SUBDOMAIN
    ? `${PROTOCOL}://${slug}.${ROOT_DOMAIN}${path}`
    : rootUrl(`${WORKSPACE_PREFIX}/${slug}${path === "/" ? "" : path}`);
}
