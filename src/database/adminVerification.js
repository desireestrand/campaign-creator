import "server-only";
import crypto from "crypto";
import { prisma } from "./prisma";
import { createSuperAdminUser, hashPassword } from "./tenants";
import { normalizeEmail } from "@/utils/email";
import { conflict, isUniqueConstraintOn } from "@/utils/error";

const VERIFICATION_TTL_MS = 30 * 60 * 1000;
const RESEND_COOLDOWN_MS = 5 * 60 * 1000;

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

export async function issueAdminVerification({ email }) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + VERIFICATION_TTL_MS);
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);

  await prisma.adminVerification.deleteMany({
    where: { expiresAt: { lte: now } },
  });

  const current = await prisma.adminVerification.findUnique({
    where: { email: normalizedEmail },
  });

  if (current) {
    if (now.getTime() - current.lastSentAt.getTime() < RESEND_COOLDOWN_MS) {
      return null;
    }

    const updated = await prisma.adminVerification.updateMany({
      where: { email: normalizedEmail, tokenHash: current.tokenHash },
      data: {
        tokenHash,
        expiresAt,
        lastSentAt: now,
      },
    });
    if (updated.count !== 1) return null;
  } else {
    try {
      await prisma.adminVerification.create({
        data: {
          email: normalizedEmail,
          tokenHash,
          expiresAt,
          lastSentAt: now,
        },
      });
    } catch (error) {
      if (isUniqueConstraintOn(error, "email")) return null;
      throw error;
    }
  }

  return token;
}

export function cancelAdminVerification(token) {
  return prisma.adminVerification.deleteMany({
    where: { tokenHash: hashToken(token) },
  });
}

export async function completeAdminVerification(token, password) {
  const configuredEmail = process.env.ADMIN_EMAIL;
  if (!configuredEmail) return false;

  const tokenHash = hashToken(token);
  const now = new Date();
  const email = normalizeEmail(configuredEmail);
  const pending = await prisma.adminVerification.findUnique({
    where: { tokenHash },
  });
  if (!pending || pending.email !== email || pending.expiresAt <= now) {
    return false;
  }

  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      const current = await tx.adminVerification.findUnique({
        where: { tokenHash },
      });
      if (!current || current.email !== email || current.expiresAt <= now) {
        return false;
      }

      const claimed = await tx.adminVerification.deleteMany({
        where: { email, tokenHash, expiresAt: { gt: now } },
      });
      if (claimed.count !== 1) return false;

      const existingUser = await tx.user.findUnique({ where: { email } });
      if (existingUser) {
        await tx.user.update({
          where: { email },
          data: {
            passwordHash,
            role: "SUPER_ADMIN",
            memberships: { deleteMany: {} },
            emailVerifiedAt: now,
            sessionVersion: { increment: 1 },
          },
        });
      } else {
        await createSuperAdminUser(tx, { email, passwordHash });
      }

      return true;
    });
  } catch (error) {
    if (isUniqueConstraintOn(error, "email")) {
      throw conflict("E-postadressen är redan registrerad", "EMAIL_EXISTS");
    }
    throw error;
  }
}
