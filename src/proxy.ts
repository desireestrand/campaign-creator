import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ROOT_DOMAIN,
  rootUrl,
  // slugFromHost, // SUBDOMAIN MODE
  isTenantPath,
  parseWorkspaceSlug,
  splitWorkspacePath,
  WORKSPACE_COOKIE,
  WORKSPACE_PREFIX,
} from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

const PUBLIC_TENANT_PATHS = ["/invite", "/login"];

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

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
  // const tenantPath = url.pathname;

  // PATH MODE: workspace pages live at /w/<slug>/... The slug is also kept
  // in a cookie so API routes (which have no prefix) know the workspace.
  const workspace = splitWorkspacePath(url.pathname);
  if (!workspace && isTenantPath(url.pathname)) {
    // Links inside the app are unprefixed ("/campaigns"): add the prefix.
    const current = parseWorkspaceSlug(
      req.cookies.get(WORKSPACE_COOKIE)?.value,
    );
    return NextResponse.redirect(
      new URL(
        current
          ? `${WORKSPACE_PREFIX}/${current}${url.pathname}${url.search}`
          : "/workspaces",
        req.url,
      ),
    );
  }
  if (workspace && !workspace.rest) {
    return NextResponse.redirect(
      new URL(
        `${WORKSPACE_PREFIX}/${workspace.slug}${CAMPAIGNS_PATH}`,
        req.url,
      ),
    );
  }
  const slug = workspace?.slug ?? null;
  const tenantPath = workspace?.rest ?? url.pathname;
  const remember = (res: NextResponse) => {
    if (slug && req.cookies.get(WORKSPACE_COOKIE)?.value !== slug) {
      res.cookies.set(WORKSPACE_COOKIE, slug, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: url.protocol === "https:",
      });
    }
    return res;
  };

  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  if (slug) {
    const rewriteToTenant = (pathname = tenantPath, search = url.search) =>
      remember(
        NextResponse.rewrite(
          new URL(`/tenant/${slug}${pathname}${search}`, req.url),
        ),
      );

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
