import "server-only";
import { prisma } from "./prisma";
import { hashPassword } from "./tenants";
import { clearedToken, hashToken, newToken } from "@/lib/tokens";
import { normalizeEmail } from "@/utils/email";
import { badRequest, conflict } from "@/utils/error";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export async function createInvite(
  tenantId: string,
  email: string,
): Promise<{ token: string } | { added: true }> {
  const normalizedEmail = normalizeEmail(email);
  const { token, tokenHash } = newToken();
  const now = new Date();
  const inviteToken = {
    tokenHash,
    tokenType: "INVITE" as const,
    tokenExpiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    tokenSentAt: now,
  };

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        role: true,
        status: true,
        memberships: { select: { tenantId: true } },
      },
    });
    const inThisTenant = existing?.memberships.some((m) => m.tenantId === tenantId);
    const inOtherTenants = existing?.memberships.some((m) => m.tenantId !== tenantId);

    if (existing?.role === "SUPER_ADMIN") {
      throw badRequest(
        "Superadmin har redan åtkomst till alla arbetsytor",
        "SUPER_ADMIN_INVITE",
      );
    }
    if (existing?.status === "ACTIVE" && inThisTenant) {
      throw badRequest(
        "Personen är redan medlem i arbetsytan",
        "ALREADY_MEMBER",
      );
    }

    const addMembership = (userId: string) =>
      tx.membership.upsert({
        where: { userId_tenantId: { userId, tenantId } },
        create: { userId, tenantId },
        update: {},
      });

    if (existing?.status === "ACTIVE") {
      await addMembership(existing.id);
      return { added: true };
    }

    if (!existing) {
      await tx.user.create({
        data: {
          email: normalizedEmail,
          status: "INVITED",
          ...inviteToken,
          memberships: { create: { tenantId } },
        },
      });
      return { token };
    }

    // A new link sets the person's password, which would also open every other workspace
    // they are invited to. Only issue one when this workspace is the only one involved.
    if (inOtherTenants) {
      throw conflict(
        "Personen har en väntande inbjudan till en annan arbetsyta. Be personen acceptera den först och bjud sedan in igen.",
        "PENDING_ELSEWHERE",
      );
    }

    await tx.user.update({
      where: { id: existing.id },
      data: {
        status: "INVITED",
        passwordHash: null,
        ...inviteToken,
      },
    });
    await addMembership(existing.id);
    return { token };
  });
}

export async function revokeInvite(tenantId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.membership.deleteMany({
      where: { tenantId, userId, user: { status: "INVITED" } },
    });
    if (count === 0) return false;

    await tx.user.deleteMany({
      where: {
        id: userId,
        status: "INVITED",
        memberships: { none: {} },
        campaigns: { none: {} },
      },
    });
    return true;
  });
}

export async function getOpenInvite(token: string) {
  if (typeof token !== "string" || !token) return null;
  const user = await prisma.user.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      email: true,
      status: true,
      tokenType: true,
      tokenExpiresAt: true,
      memberships: {
        orderBy: { createdAt: "desc" },
        select: { tenant: { select: { id: true, name: true, slug: true } } },
      },
    },
  });
  if (
    !user ||
    user.status !== "INVITED" ||
    user.tokenType !== "INVITE" ||
    !user.tokenExpiresAt ||
    user.tokenExpiresAt < new Date()
  ) {
    return null;
  }
  return {
    userId: user.id,
    email: user.email,
    tenants: user.memberships.map((m) => m.tenant),
  };
}

export async function acceptInvite(token: string, password: string) {
  const passwordHash = await hashPassword(password);
  const now = new Date();
  const tokenHash = hashToken(token);

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { tokenHash },
      select: { id: true },
    });
    if (!target) return null;

    const claimed = await tx.user.updateMany({
      where: {
        id: target.id,
        tokenHash,
        tokenType: "INVITE",
        status: "INVITED",
        tokenExpiresAt: { gt: now },
      },
      data: { passwordHash, status: "ACTIVE", ...clearedToken },
    });
    if (claimed.count !== 1) return null;

    return tx.user.findUnique({
      where: { id: target.id },
      include: {
        memberships: {
          orderBy: { createdAt: "desc" },
          select: { tenant: { select: { slug: true } } },
        },
      },
    });
  });
}
