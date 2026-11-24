import "server-only";
import bcrypt from "bcryptjs";
import type { Prisma, User } from "@prisma/client";
import { prisma } from "./prisma";
import { deleteTenantUploads } from "@/lib/storage";
import { clearedToken } from "@/lib/tokens";
import { conflict, forbidden, unauthorized } from "@/utils/error";

export async function listUsersForAdmin() {
  const users = await prisma.user.findMany({
    where: { status: { not: "DELETED" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      role: true,
      status: true,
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
  return prisma.user.count({ where: { status: { not: "DELETED" } } });
}

/** Works both inside and outside a transaction. */
type Db = Prisma.TransactionClient;

function otherActiveSuperAdmins(db: Db, userId: string) {
  return db.user.count({
    where: { id: { not: userId }, role: "SUPER_ADMIN", status: "ACTIVE" },
  });
}

function softDeleteUser(db: Db, userId: string) {
  return db.user.update({
    where: { id: userId },
    data: {
      status: "DELETED",
      role: "TENANT_USER",
      passwordHash: null,
      sessionVersion: { increment: 1 },
      ...clearedToken,
      memberships: { deleteMany: {} },
    },
  });
}

export async function canDeleteOwnAccount(
  user: Pick<User, "id" | "role"> | null | undefined,
) {
  if (!user) return false;
  if (user.role !== "SUPER_ADMIN") return true;
  return (await otherActiveSuperAdmins(prisma, user.id)) > 0;
}

export async function deleteOwnAccount(userId: string, password: string) {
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
  if (!user?.passwordHash) throw unauthorized();
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw unauthorized("Fel lösenord", "WRONG_PASSWORD");
  }

  if (user.role === "SUPER_ADMIN") {
    await prisma.$transaction(
      async (tx) => {
        if ((await otherActiveSuperAdmins(tx, userId)) === 0) {
          throw forbidden(
            "Du är den enda superadminen. Lägg till en annan superadmin innan du raderar ditt konto.",
            "LAST_SUPER_ADMIN",
          );
        }
        await softDeleteUser(tx, userId);
      },
      { isolationLevel: "Serializable" },
    );
    return;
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
  await prisma.$transaction(async (tx) => {
    await tx.tenant.deleteMany({ where: { id: { in: soloIds } } });
    await softDeleteUser(tx, userId);
  });
  await Promise.all(soloIds.map(deleteTenantUploads));
}

export async function deleteUserAccount(userId: string, actorId: string) {
  if (userId === actorId) {
    throw forbidden(
      "Radera ditt eget konto via kontomenyn",
      "CANNOT_DELETE_SELF_HERE",
    );
  }

  return prisma.$transaction(
    async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: userId },
        select: { role: true, status: true },
      });
      if (!target || target.status === "DELETED") return false;

      if (
        target.role === "SUPER_ADMIN" &&
        target.status === "ACTIVE" &&
        (await otherActiveSuperAdmins(tx, userId)) === 0
      ) {
        throw forbidden(
          "Det måste finnas minst en superadmin kvar",
          "LAST_SUPER_ADMIN",
        );
      }

      await softDeleteUser(tx, userId);
      return true;
    },
    { isolationLevel: "Serializable" },
  );
}
