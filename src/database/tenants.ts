import "server-only";
import { cache } from "react";
import bcrypt from "bcryptjs";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import {
  parseHandles,
  type WorkspaceProfile,
} from "@/validators/profileValidator";
import { deleteTenantUploads } from "@/lib/storage";
import {
  DEFAULT_AD_SETTINGS,
  type AdSettingsView,
} from "@/validators/adSettingsValidator";
import { randomReadableSlug } from "@/lib/randomSlug";
import { parseWorkspaceSlug, slugify } from "@/lib/domain";
import { normalizeEmail } from "@/utils/email";
import { PLATFORMS } from "@/lib/campaignOptions";
import { badRequest, conflict, isUniqueConstraintOn } from "@/utils/error";

export async function isEmailRegistered(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(email) },
    select: { status: true },
  });
  return !!user && user.status !== "DELETED";
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

const RESERVED_SLUGS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "auth",
  "mail",
  "static",
]);

function generateRandomSlug(tx: Prisma.TransactionClient) {
  return randomReadableSlug(
    async (slug) => !!(await tx.tenant.findUnique({ where: { slug } })),
  );
}

function assertUsableSlug(slug: string) {
  if (!parseWorkspaceSlug(slug)) {
    throw badRequest(
      "Subdomänen får bara innehålla a–z, 0–9 och bindestreck",
      "INVALID_SLUG",
    );
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw badRequest("Subdomänen är reserverad", "RESERVED_SLUG");
  }
}

const slugTaken = () =>
  conflict("Subdomänen används redan av en annan arbetsyta", "SLUG_TAKEN");

export async function createTenantWithOwner({
  orgName,
  subdomain,
  website,
  email,
  password,
}: {
  orgName: string;
  subdomain?: string | null;
  website: string;
  email: string;
  password: string;
}) {
  const normalizedEmail = normalizeEmail(email);
  const requestedSlug = subdomain || slugify(orgName) || null;
  if (requestedSlug) {
    assertUsableSlug(requestedSlug);
    if (await getTenantIdBySlug(requestedSlug)) throw slugTaken();
  }
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.upsert({
        where: { email: normalizedEmail, status: "DELETED" },
        create: { email: normalizedEmail, passwordHash },
        update: {
          passwordHash,
          role: "TENANT_USER",
          status: "ACTIVE",
          sessionVersion: { increment: 1 },
        },
        select: { id: true },
      });
      return tx.tenant.create({
        data: {
          name: orgName,
          website: website.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
          slug: await generateRandomSlug(tx),
          requestedSlug,
          slugStatus: requestedSlug ? "PENDING" : "DECLINED",
          platforms: PLATFORMS,
          memberships: { create: { role: "OWNER", userId: user.id } },
        },
      });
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

export function getTenantDashboard(slug: string) {
  return prisma.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      requestedSlug: true,
      slugStatus: true,
      avatarUrl: true,
      brandColors: true,
      platforms: true,
      onboardedAt: true,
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
          title: true,
          prompt: true,
          awareness: true,
          imageUrl: true,
          createdAt: true,
          _count: { select: { posts: { where: { chosen: true } } } },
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
} satisfies Prisma.Tenant$membershipsArgs;

type MemberRow = Prisma.MembershipGetPayload<{
  select: (typeof memberSelect)["select"];
}>;

const toMembers = (memberships: MemberRow[]) =>
  memberships.map((m) => ({
    id: m.user.id,
    email: m.user.email,
    role: m.role,
    createdAt: m.createdAt,
  }));

export async function getTenantTeam(slug: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      memberships: {
        ...memberSelect,
        where: { user: { status: "ACTIVE" } },
      },
    },
  });
  if (!tenant) return null;

  const invited = await prisma.membership.findMany({
    where: { tenantId: tenant.id, user: { status: "INVITED" } },
    orderBy: { createdAt: "desc" },
    select: {
      user: { select: { id: true, email: true, tokenExpiresAt: true } },
    },
  });

  const { memberships, ...rest } = tenant;
  return {
    ...rest,
    users: toMembers(memberships),
    invites: invited.map(({ user }) => ({
      id: user.id,
      email: user.email,
      expiresAt: user.tokenExpiresAt ?? new Date(0),
    })),
  };
}

export async function listTenantsForAdmin() {
  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      requestedSlug: true,
      slugStatus: true,
      aiConfig: { select: { model: true, apiKeyEncrypted: true } },
      createdAt: true,
      memberships: {
        ...memberSelect,
        where: { user: { status: "ACTIVE" } },
      },
      _count: { select: { campaigns: true } },
    },
  });
  return tenants.map(({ memberships, aiConfig, ...t }) => ({
    ...t,
    aiModel: aiConfig?.model ?? null,
    hasCustomAiKey: Boolean(aiConfig?.apiKeyEncrypted),
    users: toMembers(memberships),
  }));
}

export async function reviewTenantSlug(
  tenantId: string,
  action: "approve" | "decline",
) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { requestedSlug: true, slugStatus: true },
  });
  if (!tenant?.requestedSlug || tenant.slugStatus !== "PENDING") return false;

  if (action === "decline") {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { slugStatus: "DECLINED" },
    });
    return true;
  }

  assertUsableSlug(tenant.requestedSlug);
  try {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: {
        slug: tenant.requestedSlug,
        requestedSlug: null,
        slugStatus: "APPROVED",
      },
    });
  } catch (error) {
    if (isUniqueConstraintOn(error, "slug")) throw slugTaken();
    throw error;
  }
  return true;
}

export async function requestTenantSlug(tenantId: string, slug: string) {
  assertUsableSlug(slug);
  const [tenant, taken] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true, requestedSlug: true, slugStatus: true },
    }),
    prisma.tenant.findUnique({ where: { slug }, select: { id: true } }),
  ]);
  if (!tenant) throw badRequest("Arbetsytan hittades inte");
  if (tenant.requestedSlug && tenant.slugStatus === "PENDING") {
    throw conflict(
      "Det finns redan en förfrågan som väntar på godkännande",
      "SLUG_REQUEST_PENDING",
    );
  }
  if (slug === tenant.slug) {
    throw badRequest("Det är redan arbetsytans subdomän", "SLUG_UNCHANGED");
  }
  if (taken) throw slugTaken();

  return prisma.tenant.update({
    where: { id: tenantId },
    data: { requestedSlug: slug, slugStatus: "PENDING" },
    select: { slug: true, requestedSlug: true, slugStatus: true },
  });
}

export async function assignTenantSlug(tenantId: string, slug: string) {
  assertUsableSlug(slug);
  try {
    await prisma.tenant.update({
      where: { id: tenantId },
      data: { slug, requestedSlug: null, slugStatus: "APPROVED" },
    });
  } catch (error) {
    if (isUniqueConstraintOn(error, "slug")) throw slugTaken();
    throw error;
  }
}

export async function removeTenantMember(tenantId: string, userId: string) {
  const { count } = await prisma.membership.deleteMany({
    where: { userId, tenantId, role: "MEMBER" },
  });
  return count === 1;
}

export async function transferOwnership(tenantId: string, userId: string) {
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
  slug: true,
  requestedSlug: true,
  slugStatus: true,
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
  platforms: true,
  onboardedAt: true,
} satisfies Prisma.TenantSelect;

type StoredProfile = Prisma.TenantGetPayload<{ select: typeof profileSelect }>;

function withParsedHandles(profile: StoredProfile) {
  return { ...profile, handles: parseHandles(profile.handles) };
}

export async function getTenantProfile(slug: string) {
  const profile = await prisma.tenant.findUnique({
    where: { slug },
    select: profileSelect,
  });
  return profile && withParsedHandles(profile);
}

export async function updateTenantProfile(
  tenantId: string,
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
    platforms,
  }: WorkspaceProfile,
) {
  const [, profile] = await prisma.$transaction([
    prisma.tenant.updateMany({
      where: { id: tenantId, onboardedAt: null },
      data: { onboardedAt: new Date() },
    }),
    prisma.tenant.update({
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
        platforms,
      },
      select: profileSelect,
    }),
  ]);
  return withParsedHandles(profile);
}

export async function getTenantBranding(tenantIds: string[]) {
  const tenants = await prisma.tenant.findMany({
    where: { id: { in: tenantIds } },
    select: { id: true, avatarUrl: true, brandColors: true },
  });
  return Object.fromEntries(tenants.map(({ id, ...b }) => [id, b]));
}

export async function getTenantBrandColors(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { brandColors: true },
  });
  return tenant?.brandColors ?? [];
}

export async function getTenantCampaignDefaults(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: {
      name: true,
      brandColors: true,
      website: true,
      brandDescription: true,
      targetAudience: true,
      toneOfVoice: true,
      forbiddenWords: true,
      preferredCtaStyle: true,
      platforms: true,
    },
  });
  return {
    name: tenant?.name ?? "",
    platforms: tenant?.platforms ?? [],
    brandColors: tenant?.brandColors ?? [],
    website: tenant?.website ?? null,
    brandDescription: tenant?.brandDescription ?? "",
    targetAudience: tenant?.targetAudience ?? "",
    toneOfVoice: tenant?.toneOfVoice ?? "",
    forbiddenWords: tenant?.forbiddenWords ?? [],
    preferredCtaStyle: tenant?.preferredCtaStyle ?? "",
  };
}

export async function setTenantAvatar(
  tenantId: string,
  avatarUrl: string | null,
) {
  const previous = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { avatarUrl: true },
  });
  await prisma.tenant.update({ where: { id: tenantId }, data: { avatarUrl } });
  return previous?.avatarUrl ?? null;
}

export const getWorkspaceHeader = cache(async (slug: string) => {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, avatarUrl: true, brandColors: true },
  });
  if (!tenant) return null;
  const { id, ...rest } = tenant;
  return { tenantId: id, ...rest };
});

export function getTenantSlugStatus(slug: string) {
  return prisma.tenant.findUnique({
    where: { slug },
    select: { slug: true, requestedSlug: true, slugStatus: true },
  });
}

export async function getTenantIdBySlug(slug: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { slug },
    select: { id: true },
  });
  return tenant?.id ?? null;
}

export async function tenantExists(id: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id },
    select: { id: true },
  });
  return !!tenant;
}

export async function deleteTenantById(id: string) {
  await deleteTenantUploads(id);
  await prisma.tenant.delete({ where: { id } });
}

/** Null when the workspace doesn't exist; a workspace without saved AI config gets nulls. */
export async function getTenantAiSettings(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { aiConfig: { select: { model: true, apiKeyEncrypted: true } } },
  });
  return (
    tenant && {
      aiModel: tenant.aiConfig?.model ?? null,
      aiApiKeyEncrypted: tenant.aiConfig?.apiKeyEncrypted ?? null,
    }
  );
}

export async function updateTenantAiSettings(
  tenantId: string,
  data: { aiModel: string | null; aiApiKeyEncrypted?: string | null },
) {
  const config = { model: data.aiModel, apiKeyEncrypted: data.aiApiKeyEncrypted };
  await prisma.tenantAiConfig.upsert({
    where: { tenantId },
    create: { tenantId, ...config },
    update: config,
    select: { id: true },
  });
}

const adSettingsSelect = {
  beneficiary: true,
  payor: true,
  countries: true,
  ageMin: true,
  defaultDailyBudget: true,
  defaultDeliveryMode: true,
} as const;

export async function getTenantAdSettings(tenantId: string): Promise<AdSettingsView> {
  const settings = await prisma.tenantAdSettings.findUnique({
    where: { tenantId },
    select: adSettingsSelect,
  });
  if (!settings) return DEFAULT_AD_SETTINGS;
  // ALTERNATING/SIMULTANEOUS are the only modes the editor offers.
  const { defaultDeliveryMode, ...rest } = settings;
  return {
    ...rest,
    defaultDeliveryMode:
      defaultDeliveryMode === "ALTERNATING" ? "ALTERNATING" : "SIMULTANEOUS",
  };
}

export async function updateTenantAdSettings(tenantId: string, data: AdSettingsView) {
  await prisma.tenantAdSettings.upsert({
    where: { tenantId },
    create: { tenantId, ...data },
    update: data,
    select: { id: true },
  });
}
