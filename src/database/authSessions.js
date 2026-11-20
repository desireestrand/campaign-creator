import "server-only";
import { prisma } from "./prisma";

export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;

export async function createAuthSession(userId) {
  const now = new Date();
  const [, session] = await prisma.$transaction([
    prisma.authSession.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.authSession.create({
      data: {
        userId,
        expiresAt: new Date(now.getTime() + SESSION_MAX_AGE * 1000),
      },
      select: { id: true },
    }),
  ]);
  return session.id;
}

export async function isAuthSessionActive(sessionId, userId) {
  if (typeof sessionId !== "string" || !sessionId) return false;
  const session = await prisma.authSession.findUnique({
    where: { id: sessionId },
    select: { userId: true, expiresAt: true },
  });
  return (
    !!session && session.userId === userId && session.expiresAt > new Date()
  );
}

export async function revokeAuthSession(sessionId) {
  if (typeof sessionId !== "string" || !sessionId) return;
  await prisma.authSession.deleteMany({ where: { id: sessionId } });
}
