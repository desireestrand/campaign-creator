import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { ROOT_DOMAIN, rootUrl, slugFromHost } from "@/lib/domain";

const PUBLIC_TENANT_PATHS = ["/invite", "/login"];

const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1)(:\d+)?$/;

export async function proxy(req: NextRequest) {
  const url = req.nextUrl;
  const host = req.headers.get("host");

  // Dev: the session cookie is scoped to ROOT_DOMAIN (e.g. lvh.me), so a login
  // on localhost would silently lose it. Move the visitor to the right host.
  if (
    process.env.NODE_ENV === "development" &&
    host &&
    LOOPBACK_HOST.test(host) &&
    !LOOPBACK_HOST.test(ROOT_DOMAIN)
  ) {
    return NextResponse.redirect(rootUrl(`${url.pathname}${url.search}`));
  }

  const slug = slugFromHost(host);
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
