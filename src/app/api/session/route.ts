import { NextResponse } from "next/server";
import { WORKSPACE_COOKIE } from "@/lib/domain";
import {
  SESSION_COOKIE_DOMAIN,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
} from "@/lib/sessionConfig";

const expire = (name: string, domain?: string) =>
  [
    `${name}=`,
    "Path=/",
    "Max-Age=0",
    domain && `Domain=${domain}`,
    SESSION_COOKIE_OPTIONS.secure && "Secure",
  ]
    .filter(Boolean)
    .join("; ");

/**
 * Called after NextAuth's signOut. NextAuth only deletes the session cookie
 * for the configured domain; this also removes a host-only copy (left by a
 * different cookie setup) and the active-workspace cookie, so logout always
 * sticks.
 */
export function DELETE() {
  const res = new NextResponse(null, { status: 204 });
  res.headers.append("Set-Cookie", expire(SESSION_COOKIE_NAME));
  if (SESSION_COOKIE_DOMAIN) {
    res.headers.append(
      "Set-Cookie",
      expire(SESSION_COOKIE_NAME, SESSION_COOKIE_DOMAIN),
    );
  }
  res.headers.append("Set-Cookie", expire(WORKSPACE_COOKIE));
  res.headers.set("Cache-Control", "no-store");
  return res;
}
