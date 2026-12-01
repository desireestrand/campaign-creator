import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ROOT_DOMAIN,
  rootUrl,
  // slugFromHost, // SUBDOMAIN MODE
  isTenantPath,
  parseWorkspaceSlug,
  WORKSPACE_COOKIE,
  WORKSPACE_PREFIX,
} from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

const PUBLIC_TENANT_PATHS = ["/invite", "/login"];

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/** PATH MODE: "/w/<slug>/rest" → { slug, rest }. */
const PREFIXED = new RegExp(`^${WORKSPACE_PREFIX}/([^/]+)(/.*)?$`);

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const host = req.headers.get("host");

  if (
    process.env.NODE_ENV === "development" &&
    host &&
    LOOPBACK_HOST.test(host) &&
    !LOOPBACK_HOST.test(ROOT_DOMAIN)
  ) {
    return NextResponse.redirect(rootUrl(`${url.pathname}${url.search}`));
  }

  // SUBDOMAIN MODE:
  // const slug = slugFromHost(host);

  // PATH MODE: /w/<slug>/... remembers the workspace, then drops the prefix.
  const prefixed = url.pathname.match(PREFIXED);
  if (prefixed) {
    const chosen = parseWorkspaceSlug(prefixed[1]);
    if (!chosen) return NextResponse.next();
    const target = new URL(
      `${prefixed[2] ?? CAMPAIGNS_PATH}${url.search}`,
      req.url,
    );
    const res = NextResponse.redirect(target);
    res.cookies.set(WORKSPACE_COOKIE, chosen, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: url.protocol === "https:",
    });
    return res;
  }
  const slug = isTenantPath(url.pathname)
    ? parseWorkspaceSlug(req.cookies.get(WORKSPACE_COOKIE)?.value)
    : null;
  if (isTenantPath(url.pathname) && !slug) {
    return NextResponse.redirect(new URL("/workspaces", req.url));
  }

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (slug) {
    const rewriteToTenant = (pathname = url.pathname, search = url.search) =>
      NextResponse.rewrite(
        new URL(`/tenant/${slug}${pathname}${search}`, req.url),
      );

    if (PUBLIC_TENANT_PATHS.some((p) => url.pathname.startsWith(p))) {
      return rewriteToTenant();
    }

    if (!token) {
      return rewriteToTenant("/login", "");
    }

    return rewriteToTenant();
  }

  if (url.pathname.startsWith("/admin") && token?.role !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/auth/login", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|uploads|favicon.ico).*)"],
};
