import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { slugFromHost } from "@/lib/domain";
import { prisma } from "@/database/prisma";
import { getTenantIdBySlug } from "@/database/tenants";
import { isAuthSessionActive } from "@/database/authSessions";
import { unauthorized, forbidden, notFound } from "@/utils/error";

export const getCurrentUser = cache(async () => {
  await connection();
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user;
  if (!sessionUser?.id) return null;

  const [user, sessionActive] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerifiedAt: true,
        sessionVersion: true,
        memberships: {
          orderBy: { createdAt: "asc" },
          select: {
            role: true,
            tenant: { select: { id: true, slug: true, name: true } },
          },
        },
      },
    }),
    isAuthSessionActive(sessionUser.sid, sessionUser.id),
  ]);

  if (
    !user ||
    !sessionActive ||
    sessionUser.sessionVersion !== user.sessionVersion ||
    (user.role === "SUPER_ADMIN" && !user.emailVerifiedAt)
  ) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    sid: sessionUser.sid,
    memberships: user.memberships.map((m) => ({
      tenantId: m.tenant.id,
      slug: m.tenant.slug,
      name: m.tenant.name,
      role: m.role,
    })),
  };
});

export function isSuperAdmin(user) {
  return user?.role === "SUPER_ADMIN";
}

function findMembership(user, { slug, tenantId }) {
  return (
    user?.memberships?.find((m) =>
      slug ? m.slug === slug : m.tenantId === tenantId,
    ) ?? null
  );
}

export function canAccessWorkspace(user, slug) {
  return isSuperAdmin(user) || !!findMembership(user, { slug });
}

export function canManageMembers(user, tenantId) {
  return (
    isSuperAdmin(user) || findMembership(user, { tenantId })?.role === "OWNER"
  );
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireTenantUser() {
  const user = await requireAuth();
  const slug = slugFromHost((await headers()).get("host"));
  if (!slug) {
    throw unauthorized("Ingen arbetsyta vald");
  }

  if (isSuperAdmin(user)) {
    const tenantId = await getTenantIdBySlug(slug);
    if (!tenantId) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }
    return { user, tenantId };
  }

  const membership = findMembership(user, { slug });
  if (!membership) {
    throw forbidden("Du är inte medlem i den här arbetsytan");
  }
  return { user, tenantId: membership.tenantId };
}

export async function requireSuperAdminUser() {
  const user = await requireAuth();
  if (!isSuperAdmin(user)) {
    throw forbidden("Kräver superadmin-behörighet");
  }
  return user;
}
