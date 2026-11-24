import "server-only";
import { prisma } from "./prisma";
import { hashPassword } from "./tenants";
import { clearedToken, hashToken, newToken } from "@/lib/tokens";
import { normalizeEmail } from "@/utils/email";

const VERIFICATION_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 5 * 60 * 1000;

export async function issueAdminVerification({ email }: { email: string }) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date();
  const { token, tokenHash } = newToken();
  const tokenData = {
    tokenHash,
    tokenType: "ADMIN_VERIFICATION" as const,
    tokenExpiresAt: new Date(now.getTime() + VERIFICATION_TTL_MS),
    tokenSentAt: now,
  };

  return prisma.$transaction(
    async (tx) => {
      const current = await tx.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, tokenType: true, tokenSentAt: true },
      });

      if (!current) {
        await tx.user.create({
          data: {
            email: normalizedEmail,
            role: "SUPER_ADMIN",
            status: "PENDING",
            ...tokenData,
          },
        });
        return token;
      }

      if (
        current.tokenType === "ADMIN_VERIFICATION" &&
        current.tokenSentAt &&
        now.getTime() - current.tokenSentAt.getTime() < RESEND_COOLDOWN_MS
      ) {
        return null;
      }

      await tx.user.update({ where: { id: current.id }, data: tokenData });
      return token;
    },
    { isolationLevel: "Serializable" },
  );
}

export function cancelAdminVerification(token: string) {
  return prisma.user.updateMany({
    where: { tokenHash: hashToken(token), tokenType: "ADMIN_VERIFICATION" },
    data: clearedToken,
  });
}

export async function completeAdminVerification(
  token: string,
  password: string,
) {
  const configuredEmail = process.env.ADMIN_EMAIL;
  if (!configuredEmail) return null;

  const email = normalizeEmail(configuredEmail);
  const tokenHash = hashToken(token);
  const now = new Date();
  const passwordHash = await hashPassword(password);

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.user.updateMany({
      where: {
        email,
        tokenHash,
        tokenType: "ADMIN_VERIFICATION",
        tokenExpiresAt: { gt: now },
      },
      data: {
        passwordHash,
        role: "SUPER_ADMIN",
        status: "ACTIVE",
        sessionVersion: { increment: 1 },
        ...clearedToken,
      },
    });
    if (claimed.count !== 1) return null;

    const user = await tx.user.update({
      where: { email },
      data: { memberships: { deleteMany: {} } },
    });
    return user;
  });
}
