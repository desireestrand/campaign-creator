import CredentialsProvider from "next-auth/providers/credentials";
import { decode } from "next-auth/jwt";
import bcrypt from "bcryptjs";
import { prisma } from "@/database/prisma";
import {
  SESSION_MAX_AGE,
  createAuthSession,
  revokeAuthSession,
} from "@/database/authSessions";
import { normalizeEmail } from "@/utils/email";

const SESSION_COOKIE = /^(?:__Secure-)?next-auth\.session-token(?:\.(\d+))?$/;

async function verifyPassword(email, password) {
  if (typeof email !== "string" || typeof password !== "string") return null;

  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return null;
  }

  if (user.role === "SUPER_ADMIN" && !user.emailVerifiedAt) {
    return null;
  }

  return user;
}

function sessionTokenFromCookieHeader(header) {
  if (typeof header !== "string") return null;
  const chunks = [];
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const match = part.slice(0, eq).trim().match(SESSION_COOKIE);
    if (!match) continue;
    const value = decodeURIComponent(part.slice(eq + 1).trim());
    if (match[1] === undefined) return value;
    chunks[Number(match[1])] = value;
  }
  return chunks.length ? chunks.join("") : null;
}

export async function revokePreviousSession(cookieHeader) {
  const raw = sessionTokenFromCookieHeader(cookieHeader);
  if (!raw) return;
  const previous = await decode({
    token: raw,
    secret: process.env.NEXTAUTH_SECRET,
  }).catch(() => null);
  await revokeAuthSession(previous?.sid);
}

export function sessionClaims(user, sid) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    sid,
  };
}

export const authOptions = {
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "E-post", type: "email" },
        password: { label: "Lösenord", type: "password" },
      },
      async authorize(credentials, req) {
        const user = await verifyPassword(
          credentials?.email,
          credentials?.password,
        );
        if (!user) return null;

        await revokePreviousSession(req?.headers?.cookie);
        return sessionClaims(user, await createAuthSession(user.id));
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
        token.sid = user.sid;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id ?? "";
      session.user.role = token.role ?? "TENANT_USER";
      session.user.sessionVersion = token.sessionVersion ?? 0;
      session.user.sid = token.sid ?? "";
      return session;
    },
  },
  events: {
    async signOut({ token }) {
      await revokeAuthSession(token?.sid);
    },
  },
};
