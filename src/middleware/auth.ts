import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  parseWorkspaceSlug,
  slugFromHost,
  TENANT_ROUTING,
  WORKSPACE_COOKIE,
} from "@/lib/domain";
import { prisma } from "@/database/prisma";
import { getTenantIdBySlug } from "@/database/tenants";
import { unauthorized, forbidden, notFound } from "@/utils/error";

export const getCurrentUser = cache(async () => {
  await connection();
  const session = await getServerSession(authOptions);
  const sessionUser = session?.user;
  if (!sessionUser?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
      sessionVersion: true,
      memberships: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          tenant: {
            select: {
              id: true,
              slug: true,
              name: true,
              avatarUrl: true,
              brandColors: true,
            },
          },
        },
      },
    },
  });

  if (
    !user ||
    user.status !== "ACTIVE" ||
    sessionUser.sessionVersion !== user.sessionVersion
  ) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    loginAt: sessionUser.loginAt,
    memberships: user.memberships.map((m) => ({
      tenantId: m.tenant.id,
      slug: m.tenant.slug,
      name: m.tenant.name,
      avatarUrl: m.tenant.avatarUrl,
      brandColors: m.tenant.brandColors,
      role: m.role,
    })),
  };
});

export type CurrentUser = NonNullable<
  Awaited<ReturnType<typeof getCurrentUser>>
>;
type MaybeUser = CurrentUser | null | undefined;

export function isSuperAdmin(user: MaybeUser) {
  return user?.role === "SUPER_ADMIN";
}

function findMembership(
  user: MaybeUser,
  by: { slug: string } | { tenantId: string },
) {
  return (
    user?.memberships.find((m) =>
      "slug" in by ? m.slug === by.slug : m.tenantId === by.tenantId,
    ) ?? null
  );
}

export function canAccessWorkspace(user: MaybeUser, slug: string) {
  return isSuperAdmin(user) || !!findMembership(user, { slug });
}

export function canManageMembers(user: MaybeUser, tenantId: string) {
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
  // API routes have no workspace in their path: use the host or the cookie.
  const slug =
    TENANT_ROUTING === "subdomain"
      ? slugFromHost((await headers()).get("host"))
      : parseWorkspaceSlug((await cookies()).get(WORKSPACE_COOKIE)?.value);
  if (!slug) {
    throw unauthorized("Ingen arbetsyta vald");
  }

  if (isSuperAdmin(user)) {
    const tenantId = await getTenantIdBySlug(slug);
    if (!tenantId) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }
    return { user, tenantId, slug };
  }

  const membership = findMembership(user, { slug });
  if (!membership) {
    throw forbidden("Du är inte medlem i den här arbetsytan");
  }
  return { user, tenantId: membership.tenantId, slug };
}

export async function requireSuperAdminUser() {
  const user = await requireAuth();
  if (!isSuperAdmin(user)) {
    throw forbidden("Kräver superadmin-behörighet");
  }
  return user;
}
