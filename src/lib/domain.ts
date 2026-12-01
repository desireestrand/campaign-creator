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

/** SUBDOMAIN MODE: workspace slug from a Host header, or null on the root domain. */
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

/*
 * ─── Workspace routing ──────────────────────────────────────────────────────
 * TEMPORARY PATH MODE, for testing on *.vercel.app (no wildcard subdomains):
 * a workspace is opened via /w/<slug>/..., which stores the slug in the
 * WORKSPACE_COOKIE and redirects to the same path without the prefix
 * (see src/proxy.ts). Workspace pages and API routes read the cookie.
 *
 * GO LIVE WITH SUBDOMAINS: search the code for "SUBDOMAIN MODE", restore the
 * commented-out blocks and delete the "PATH MODE" blocks next to them.
 */

/** PATH MODE: URL prefix that opens a workspace. */
export const WORKSPACE_PREFIX = "/w";
/** PATH MODE: cookie holding the active workspace's slug. */
export const WORKSPACE_COOKIE = "floda-workspace";

/** PATH MODE: workspace routes, served on the root domain via the cookie. */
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

/** PATH MODE: "/w/<slug>/rest" → { slug, rest } (rest may be ""), else null. */
export function splitWorkspacePath(pathname: string) {
  const match = pathname.match(/^\/w\/([^/]+)(\/.*)?$/);
  const slug = match && parseWorkspaceSlug(match[1]);
  return slug ? { slug, rest: match[2] ?? "" } : null;
}

/** PATH MODE: the path inside the workspace, e.g. "/w/acme/team" → "/team". */
export function stripWorkspacePrefix(pathname: string) {
  return splitWorkspacePath(pathname)?.rest || pathname;
}

export function isTenantPath(pathname: string) {
  return TENANT_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

// SUBDOMAIN MODE:
// /** Text around a slug input, so it reads as the full address. */
// export const SLUG_INPUT_AFFIX = { before: "", after: `.${ROOT_DOMAIN}` };
//
// export function workspaceHost(slug: string) {
//   return `${slug}.${ROOT_DOMAIN}`;
// }
//
// export function tenantUrl(slug: string, path = "/") {
//   return `${PROTOCOL}://${slug}.${ROOT_DOMAIN}${path}`;
// }

// PATH MODE:
/** Text around a slug input, so it reads as the full address. */
export const SLUG_INPUT_AFFIX = {
  before: `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/`,
  after: "",
};

export function workspaceHost(slug: string) {
  return `${ROOT_DOMAIN}${WORKSPACE_PREFIX}/${slug}`;
}

export function tenantUrl(slug: string, path = "/") {
  return rootUrl(`${WORKSPACE_PREFIX}/${slug}${path === "/" ? "" : path}`);
}
