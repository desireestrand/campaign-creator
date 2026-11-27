import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { User } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/database/prisma";
import {
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  SESSION_MAX_AGE,
} from "@/lib/sessionConfig";
import { normalizeEmail } from "@/utils/email";

async function verifyPassword(email: unknown, password: unknown) {
  if (typeof email !== "string" || typeof password !== "string") return null;

  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    !user.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    return null;
  }

  return user;
}

/** What goes into the session JWT; must match src/types/next-auth.d.ts. */
export function sessionClaims(
  user: Pick<User, "id" | "email" | "role" | "sessionVersion">,
) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
}

export const authOptions: AuthOptions = {
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE },
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE_NAME,
      options: SESSION_COOKIE_OPTIONS,
    },
  },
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
      async authorize(credentials) {
        const user = await verifyPassword(
          credentials?.email,
          credentials?.password,
        );
        return user ? sessionClaims(user) : null;
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion;
        // Set once per login, so UI can reset per-login state (e.g. dismissed notices).
        token.loginAt = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id ?? "";
      session.user.role = token.role ?? "TENANT_USER";
      session.user.sessionVersion = token.sessionVersion ?? 0;
      session.user.loginAt = token.loginAt ?? 0;
      return session;
    },
  },
};
