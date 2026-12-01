// import { ROOT_DOMAIN } from "./domain"; // SUBDOMAIN MODE

export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

const secure = process.env.NEXTAUTH_URL?.startsWith("https://") ?? false;

export const SESSION_COOKIE_NAME = `${secure ? "__Secure-" : ""}next-auth.session-token`;

// SUBDOMAIN MODE: share the session cookie with all workspace subdomains.
// const hostname = ROOT_DOMAIN.split(":")[0];
// export const SESSION_COOKIE_DOMAIN = hostname.includes(".")
//   ? `.${hostname}`
//   : undefined;
//
// if (!SESSION_COOKIE_DOMAIN) {
//   console.warn(
//     `[auth] NEXT_PUBLIC_ROOT_DOMAIN "${ROOT_DOMAIN}" has no dot, so the session cookie ` +
//       "cannot be shared with workspace subdomains and login will loop. Use e.g. lvh.me:3000 locally.",
//   );
// }

// PATH MODE: everything runs on one host, so a host-only cookie is enough.
export const SESSION_COOKIE_DOMAIN: string | undefined = undefined;

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure,
  ...(SESSION_COOKIE_DOMAIN ? { domain: SESSION_COOKIE_DOMAIN } : {}),
};
