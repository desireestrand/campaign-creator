import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { slugFromHost } from "@/lib/domain";

const PUBLIC_TENANT_PATHS = ["/welcome", "/invite", "/login"];

export async function proxy(req) {
  const url = req.nextUrl;
  const slug = slugFromHost(req.headers.get("host"));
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
