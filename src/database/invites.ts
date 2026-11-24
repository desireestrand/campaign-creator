import "server-only";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { hashPassword } from "./tenants";
import { normalizeEmail } from "@/utils/email";
import {
  badRequest,
  conflict,
  isUniqueConstraintOn,
  unauthorized,
} from "@/utils/error";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function createInvite(tenantId, email) {
  return prisma.invite.create({
    data: {
      email: normalizeEmail(email),
      token: crypto.randomBytes(24).toString("hex"),
      tenantId,
      expiresAt: new Date(Date.now() + INVITE_TTL_MS),
    },
  });
}

export function revokeInvite(tenantId, id) {
  return prisma.invite.deleteMany({ where: { id, tenantId } });
}

export async function getOpenInvite(token) {
  const invite = await prisma.invite.findUnique({
    where: { token },
    include: { tenant: { select: { name: true, slug: true } } },
  });
  if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
    return null;
  }
  const account = await prisma.user.findUnique({
    where: { email: invite.email },
    select: { id: true },
  });
  return { ...invite, hasAccount: !!account };
}

export async function acceptInvite({ id, email, tenantId }, password) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, role: true, passwordHash: true },
  });
  if (existing?.role === "SUPER_ADMIN") {
    throw badRequest(
      "Superadmin har redan åtkomst till alla arbetsytor",
      "SUPER_ADMIN_INVITE",
    );
  }
  if (existing && !(await bcrypt.compare(password, existing.passwordHash))) {
    throw unauthorized(
      "Fel lösenord för ditt befintliga konto",
      "WRONG_PASSWORD",
    );
  }
  const passwordHash = existing ? null : await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      const claimed = await tx.invite.updateMany({
        where: {
          id,
          tenantId,
          email: normalizedEmail,
          acceptedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });
      if (claimed.count !== 1) return false;

      if (existing) {
        await tx.membership.upsert({
          where: { userId_tenantId: { userId: existing.id, tenantId } },
          create: { userId: existing.id, tenantId },
          update: {},
        });
        return existing.id;
      }
      const created = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          memberships: { create: { tenantId } },
        },
        select: { id: true },
      });
      return created.id;
    });
  } catch (error) {
    if (isUniqueConstraintOn(error, "email")) {
      throw conflict(
        "Det finns redan ett konto med den här e-postadressen",
        "EMAIL_EXISTS",
      );
    }
    throw error;
  }
}
