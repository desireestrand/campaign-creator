import "server-only";
import { encode } from "next-auth/jwt";
import { sessionClaims } from "@/lib/auth";
import { SESSION_MAX_AGE } from "@/database/authSessions";

export function canEnterWorkspace(user, slug) {
  return (
    !!user &&
    (user.role === "SUPER_ADMIN" ||
      user.memberships.some((m) => m.tenant.slug === slug))
  );
}

export function redirectTo(location) {
  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

export async function redirectWithSession(location, user, sessionId) {
  const claims = sessionClaims(user, sessionId);
  const jwt = await encode({
    token: { ...claims, sub: claims.id },
    secret: process.env.NEXTAUTH_SECRET,
    maxAge: SESSION_MAX_AGE,
  });

  const secure = process.env.NEXTAUTH_URL?.startsWith("https://") ?? false;
  const res = redirectTo(location);
  res.headers.append(
    "Set-Cookie",
    [
      `${secure ? "__Secure-" : ""}next-auth.session-token=${jwt}`,
      "Path=/",
      `Max-Age=${SESSION_MAX_AGE}`,
      "HttpOnly",
      "SameSite=Lax",
      secure && "Secure",
    ]
      .filter(Boolean)
      .join("; "),
  );
  return res;
}
