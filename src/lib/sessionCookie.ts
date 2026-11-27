import "server-only";
import { encode } from "next-auth/jwt";
import type { User } from "@prisma/client";
import { sessionClaims } from "@/lib/auth";
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  SESSION_MAX_AGE,
} from "@/lib/sessionConfig";

/** Builds a Set-Cookie header that logs `user` in (same cookie NextAuth uses). */
export async function sessionCookie(
  user: Pick<User, "id" | "email" | "role" | "sessionVersion">,
) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  const claims = sessionClaims(user);
  const jwt = await encode({
    token: { ...claims, sub: claims.id, loginAt: Date.now() },
    secret,
    maxAge: SESSION_MAX_AGE,
  });

  const { domain, secure } = SESSION_COOKIE_OPTIONS;
  return [
    `${SESSION_COOKIE_NAME}=${jwt}`,
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE}`,
    "HttpOnly",
    "SameSite=Lax",
    domain && `Domain=${domain}`,
    secure && "Secure",
  ]
    .filter(Boolean)
    .join("; ");
}
