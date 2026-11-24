import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { deleteTenantUploads } from "@/lib/storage";
import { conflict, forbidden, unauthorized } from "@/utils/error";

export async function listUsersForAdmin() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      createdAt: true,
      memberships: {
        orderBy: { createdAt: "asc" },
        select: {
          role: true,
          createdAt: true,
          tenant: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  });
  return users.map(({ memberships, ...u }) => ({
    ...u,
    workspaces: memberships.map((m) => ({
      tenantId: m.tenant.id,
      name: m.tenant.name,
      slug: m.tenant.slug,
      role: m.role,
      joinedAt: m.createdAt,
    })),
  }));
}

export function countUsers() {
  return prisma.user.count();
}

export async function deleteOwnAccount(userId, password) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      passwordHash: true,
      memberships: {
        where: { role: "OWNER" },
        select: {
          tenant: {
            select: {
              id: true,
              name: true,
              _count: { select: { memberships: true } },
            },
          },
        },
      },
    },
  });
  if (!user) throw unauthorized();
  if (user.role === "SUPER_ADMIN") {
    throw forbidden("Superadmin-kontot kan inte raderas här");
  }
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized("Fel lösenord", "WRONG_PASSWORD");
  }

  const owned = user.memberships.map((m) => m.tenant);
  const shared = owned.filter((t) => t._count.memberships > 1);
  if (shared.length > 0) {
    throw conflict(
      `Du är ägare till ${shared.map((t) => t.name).join(", ")}, som har fler medlemmar. Gör någon annan till ägare under Team först, eller ta bort de andra medlemmarna.`,
      "OWNS_SHARED_WORKSPACE",
    );
  }

  const soloIds = owned.map((t) => t.id);
  await prisma.$transaction([
    prisma.tenant.deleteMany({ where: { id: { in: soloIds } } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  await Promise.all(soloIds.map(deleteTenantUploads));
}

export async function deleteUserAccount(userId) {
  const { count } = await prisma.user.deleteMany({
    where: { id: userId, role: { not: "SUPER_ADMIN" } },
  });
  return count === 1;
}
