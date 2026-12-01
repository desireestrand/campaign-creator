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

/*
 * ─── Workspace routing ──────────────────────────────────────────────────────
 * Set by NEXT_PUBLIC_TENANT_ROUTING (read at build time, so redeploy after
 * changing it):
 *
 * - "path" (default, for testing): workspaces live at <root>/w/<slug>/...
 *   Works on any domain, e.g. *.vercel.app, which has no wildcard
 *   subdomains. The active slug is also kept in WORKSPACE_COOKIE, because
 *   API routes have no /w/<slug> prefix.
 * - "subdomain" (live): workspaces live at <slug>.<root>/... Needs a domain
 *   with a wildcard DNS record (*.example.com) pointed at the app.
 */
export type TenantRouting = "path" | "subdomain";

export const TENANT_ROUTING: TenantRouting =
  process.env.NEXT_PUBLIC_TENANT_ROUTING === "subdomain" ? "subdomain" : "path";

const BY_SUBDOMAIN = TENANT_ROUTING === "subdomain";

/** Path mode: URL prefix that opens a workspace. */
export const WORKSPACE_PREFIX = "/w";
/** Path mode: cookie holding the active workspace's slug. */
export const WORKSPACE_COOKIE = "floda-workspace";

/** Path mode: workspace routes, served on the root domain. */
const TENANT_PATHS = [
  "/campaigns",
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

/** Path mode: "/w/<slug>/rest" → { slug, rest } (rest may be ""), else null. */
export function splitWorkspacePath(pathname: string) {
  const match = pathname.match(PREFIXED_PATH);
  const slug = match && parseWorkspaceSlug(match[1]);
  return slug ? { slug, rest: match[2] ?? "" } : null;
}

/** Subdomain mode: workspace slug from a Host header, or null on the root domain. */
export function slugFromHost(host: string | null | undefined) {
  const suffix = `.${ROOT_DOMAIN}`;
  if (!host?.endsWith(suffix)) return null;
  return parseWorkspaceSlug(host.slice(0, -suffix.length));
}

/** The path inside the workspace, e.g. "/w/acme/team" → "/team". */
export function stripWorkspacePrefix(pathname: string) {
  if (BY_SUBDOMAIN) return pathname;
  return splitWorkspacePath(pathname)?.rest || pathname;
}

/** Text around a slug input, so it reads as the full address. */
export const SLUG_INPUT_AFFIX = BY_SUBDOMAIN
  ? { before: "", after: `.${ROOT_DOMAIN}` }
  : { before: `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/`, after: "" };

/** The workspace's address as shown to people (without protocol). */
export function workspaceHost(slug: string) {
  return BY_SUBDOMAIN
    ? `${slug}.${ROOT_DOMAIN}`
    : `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/${slug}`;
}

/** Absolute URL to a page inside a workspace. */
export function tenantUrl(slug: string, path = "/") {
  return BY_SUBDOMAIN
    ? `${PROTOCOL}://${slug}.${ROOT_DOMAIN}${path}`
    : rootUrl(`${WORKSPACE_PREFIX}/${slug}${path === "/" ? "" : path}`);
}
