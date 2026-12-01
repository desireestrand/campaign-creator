import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ROOT_DOMAIN,
  rootUrl,
  isTenantPath,
  parseWorkspaceSlug,
  slugFromHost,
  splitWorkspacePath,
  TENANT_ROUTING,
  WORKSPACE_COOKIE,
  WORKSPACE_PREFIX,
} from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

const PUBLIC_TENANT_PATHS = ["/invite", "/login"];

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

/** Which workspace a request is for, and the page inside it. */
type Resolved =
  { slug: string; tenantPath: string } | { slug: null } | { redirect: string };

/** <slug>.<root>/page */
function bySubdomain(req: NextRequest): Resolved {
  const slug = slugFromHost(req.headers.get("host"));
  return slug ? { slug, tenantPath: req.nextUrl.pathname } : { slug: null };
}

/** <root>/w/<slug>/page */
function byPath(req: NextRequest): Resolved {
  const { pathname, search } = req.nextUrl;
  const workspace = splitWorkspacePath(pathname);
  if (workspace) {
    return workspace.rest
      ? { slug: workspace.slug, tenantPath: workspace.rest }
      : { redirect: `${WORKSPACE_PREFIX}/${workspace.slug}${CAMPAIGNS_PATH}` };
  }
  if (isTenantPath(pathname)) {
    // Links inside the app are unprefixed ("/campaigns"): add the prefix.
    const current = parseWorkspaceSlug(
      req.cookies.get(WORKSPACE_COOKIE)?.value,
    );
    return {
      redirect: current
        ? `${WORKSPACE_PREFIX}/${current}${pathname}${search}`
        : "/workspaces",
    };
  }
  return { slug: null };
}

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

  const resolved =
    TENANT_ROUTING === "subdomain" ? bySubdomain(req) : byPath(req);
  if ("redirect" in resolved) {
    return NextResponse.redirect(new URL(resolved.redirect, req.url));
  }

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (resolved.slug) {
    const { slug, tenantPath } = resolved;
    const rewriteToTenant = (pathname = tenantPath, search = url.search) => {
      const res = NextResponse.rewrite(
        new URL(`/tenant/${slug}${pathname}${search}`, req.url),
      );
      // Path mode: API routes read the workspace from this cookie.
      if (
        TENANT_ROUTING === "path" &&
        req.cookies.get(WORKSPACE_COOKIE)?.value !== slug
      ) {
        res.cookies.set(WORKSPACE_COOKIE, slug, {
          path: "/",
          httpOnly: true,
          sameSite: "lax",
          secure: url.protocol === "https:",
        });
      }
      return res;
    };

    if (PUBLIC_TENANT_PATHS.some((p) => tenantPath.startsWith(p))) {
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
