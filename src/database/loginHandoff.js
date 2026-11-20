import "server-only";
import crypto from "crypto";
import { prisma } from "./prisma";

const HANDOFF_TTL_MS = 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export async function createLoginHandoff(userId, sessionId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = new Date();

  await prisma.$transaction([
    prisma.loginHandoff.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.loginHandoff.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        sessionId,
        expiresAt: new Date(now.getTime() + HANDOFF_TTL_MS),
      },
    }),
  ]);

  return token;
}

export async function consumeLoginHandoff(token) {
  const handoff = await prisma.loginHandoff
    .delete({
      where: { tokenHash: hashToken(token) },
      include: {
        user: {
          include: {
            memberships: { select: { tenant: { select: { slug: true } } } },
          },
        },
        session: { select: { userId: true, expiresAt: true } },
      },
    })
    .catch(() => null);

  const now = new Date();
  if (
    !handoff ||
    handoff.expiresAt < now ||
    handoff.session.userId !== handoff.userId ||
    handoff.session.expiresAt < now
  ) {
    return null;
  }
  return { user: handoff.user, sessionId: handoff.sessionId };
}
