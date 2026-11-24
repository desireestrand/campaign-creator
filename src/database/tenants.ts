import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { deleteTenantUploads } from "@/lib/storage";
import { slugify } from "@/lib/domain";
import { normalizeEmail } from "@/utils/email";
import { conflict, isUniqueConstraintOn } from "@/utils/error";

export async function isEmailRegistered(email) {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { id: true },
  });
  return !!user;
}

export function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

async function generateUniqueSlug(name, tx) {
  const base = slugify(name) || "workspace";
  let slug = base;
  for (let n = 1; await tx.tenant.findUnique({ where: { slug } }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

export async function createTenantWithOwner({ orgName, email, password }) {
  const normalizedEmail = normalizeEmail(email);
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) =>
      tx.tenant.create({
        data: {
          name: orgName,
          slug: await generateUniqueSlug(orgName, tx),
          memberships: {
            create: {
              role: "OWNER",
              user: { create: { email: normalizedEmail, passwordHash } },
            },
          },
        },
      }),
    );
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

export function createSuperAdminUser(tx, { email, passwordHash }) {
  return tx.user.create({
    data: {
      email,
      passwordHash,
      role: "SUPER_ADMIN",
      emailVerifiedAt: new Date(),
    },
  });
}

export function getTenantDashboard(slug) {
  return prisma.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      website: true,
      brandDescription: true,
      targetAudience: true,
      toneOfVoice: true,
      forbiddenWords: true,
      preferredCtaStyle: true,
      campaigns: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orgName: true,
          tonality: true,
          targetGroup: true,
          description: true,
          imageUrl: true,
          createdAt: true,
          _count: { select: { posts: true } },
        },
      },
    },
  });
}

const memberSelect = {
  orderBy: { createdAt: "asc" },
  select: {
    role: true,
    createdAt: true,
    user: { select: { id: true, email: true } },
  },
};

const toMembers = (memberships) =>
  memberships.map((m) => ({
    id: m.user.id,
    email: m.user.email,
    role: m.role,
    createdAt: m.createdAt,
  }));

export async function getTenantTeam(slug) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      memberships: memberSelect,
      invites: {
        where: { acceptedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, token: true, expiresAt: true },
      },
    },
  });
  if (!tenant) return null;
  const { memberships, ...rest } = tenant;
  return { ...rest, users: toMembers(memberships) };
}

export async function listTenantsForAdmin() {
  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      createdAt: true,
      memberships: memberSelect,
      _count: { select: { campaigns: true } },
    },
  });
  return tenants.map(({ memberships, ...t }) => ({
    ...t,
    users: toMembers(memberships),
  }));
}

export async function isWorkspaceMember(tenantId, email) {
  const membership = await prisma.membership.findFirst({
    where: { tenantId, user: { email: normalizeEmail(email) } },
    select: { id: true },
  });
  return !!membership;
}

export async function removeTenantMember(tenantId, userId) {
  const { count } = await prisma.membership.deleteMany({
    where: { userId, tenantId, role: "MEMBER" },
  });
  return count === 1;
}

export async function transferOwnership(tenantId, userId) {
  return prisma.$transaction(async (tx) => {
    const target = await tx.membership.findUnique({
      where: { userId_tenantId: { userId, tenantId } },
      select: { role: true },
    });
    if (!target || target.role !== "MEMBER") return false;

    await tx.membership.updateMany({
      where: { tenantId, role: "OWNER" },
      data: { role: "MEMBER" },
    });
    await tx.membership.update({
      where: { userId_tenantId: { userId, tenantId } },
      data: { role: "OWNER" },
    });
    return true;
  });
}

const profileSelect = {
  id: true,
  name: true,
  avatarUrl: true,
  website: true,
  senderEmail: true,
  handles: true,
  brandColors: true,
  brandDescription: true,
  targetAudience: true,
  toneOfVoice: true,
  forbiddenWords: true,
  preferredCtaStyle: true,
};

export function getTenantProfile(slug) {
  return prisma.tenant.findUnique({ where: { slug }, select: profileSelect });
}

export function updateTenantProfile(
  tenantId,
  {
    website,
    senderEmail,
    handles,
    brandColors,
    brandDescription,
    targetAudience,
    toneOfVoice,
    forbiddenWords,
    preferredCtaStyle,
  },
) {
  return prisma.tenant.update({
    where: { id: tenantId },
    data: {
      website,
      senderEmail,
      handles,
      brandColors,
      brandDescription,
      targetAudience,
      toneOfVoice,
      forbiddenWords,
      preferredCtaStyle,
    },
    select: profileSelect,
  });
}

export async function getTenantBranding(tenantIds) {
  const tenants = await prisma.tenant.findMany({
    where: { id: { in: tenantIds } },
    select: { id: true, avatarUrl: true, brandColors: true },
  });
  return Object.fromEntries(tenants.map(({ id, ...b }) => [id, b]));
}

export async function getTenantBrandColors(tenantId) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { brandColors: true },
  });
  return tenant?.brandColors ?? [];
}

export async function getTenantCampaignDefaults(tenantId) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      brandColors: true,
      website: true,
      brandDescription: true,
      targetAudience: true,
      toneOfVoice: true,
      forbiddenWords: true,
      preferredCtaStyle: true,
    },
  });
  return {
    brandColors: tenant?.brandColors ?? [],
    website: tenant?.website ?? null,
    brandDescription: tenant?.brandDescription ?? "",
    targetAudience: tenant?.targetAudience ?? "",
    toneOfVoice: tenant?.toneOfVoice ?? "",
    forbiddenWords: tenant?.forbiddenWords ?? [],
    preferredCtaStyle: tenant?.preferredCtaStyle ?? "",
  };
}

export async function setTenantAvatar(tenantId, avatarUrl) {
  const previous = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { avatarUrl: true },
  });
  await prisma.tenant.update({ where: { id: tenantId }, data: { avatarUrl } });
  return previous?.avatarUrl ?? null;
}

export async function getTenantIdBySlug(slug) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true },
  });
  return tenant?.id ?? null;
}

export async function tenantExists(id) {
  const tenant = await prisma.tenant.findUnique({
    where: { id },
    select: { id: true },
  });
  return !!tenant;
}

export async function deleteTenantById(id) {
  await deleteTenantUploads(id);
  await prisma.tenant.delete({ where: { id } });
}
