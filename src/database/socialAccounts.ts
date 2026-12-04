import "server-only";
import type { Publication, PublicationStatus, Variant } from "@prisma/client";
import { prisma } from "./prisma";
import {
  ORGANIC_PLATFORMS,
  PUBLISH_PLATFORMS,
  type OrganicPlatform,
  type MetaAdAccountView,
  type MetaPageView,
  type PublicationView,
  type PublishPlatform,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import { parseHandles } from "@/validators/profileValidator";

export async function getSocialAccountViews(
  tenantId: string,
): Promise<SocialAccountView[]> {
  const [rows, adAccount] = await Promise.all([
    prisma.socialAccount.findMany({
      where: { tenantId },
      select: { platform: true, name: true, demo: true, tokenExpiresAt: true },
    }),
    getSelectedMetaAdAccount(tenantId),
  ]);
  const organic = ORGANIC_PLATFORMS.flatMap((platform) => {
    const row = rows.find((r) => r.platform === platform);
    return row
      ? [
          {
            platform,
            name: row.name,
            demo: row.demo,
            tokenExpiresAt: row.tokenExpiresAt?.toISOString() ?? null,
            currency: null,
          },
        ]
      : [];
  });
  return adAccount
    ? [
        ...organic,
        {
          platform: "META_ADS",
          name: adAccount.name,
          demo: adAccount.demo,
          tokenExpiresAt: adAccount.tokenExpiresAt?.toISOString() ?? null,
          currency: adAccount.currency,
        },
      ]
    : organic;
}

/** The ad account META_ADS campaigns are created in, if one is selected. */
export async function getSelectedMetaAdAccount(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { metaAdAccountId: true },
  });
  return tenant?.metaAdAccountId
    ? getMetaAdAccount(tenantId, tenant.metaAdAccountId)
    : null;
}

export async function getTenantIdentity(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true, slug: true, handles: true },
  });
  return tenant && { ...tenant, handles: parseHandles(tenant.handles) };
}

export function getSocialAccount(tenantId: string, platform: OrganicPlatform) {
  return prisma.socialAccount.findUnique({
    where: { tenantId_platform: { tenantId, platform } },
  });
}

export interface NewSocialAccount {
  platform: OrganicPlatform;
  demo: boolean;
  externalId: string;
  name: string;
  accessTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
}

export async function replaceSocialAccounts(
  tenantId: string,
  platforms: OrganicPlatform[],
  accounts: NewSocialAccount[],
) {
  await prisma.$transaction([
    prisma.socialAccount.deleteMany({
      where: { tenantId, platform: { in: platforms } },
    }),
    prisma.socialAccount.createMany({
      data: accounts.map((a) => ({ ...a, tenantId })),
    }),
  ]);
}

export interface NewMetaPage {
  demo: boolean;
  pageId: string;
  name: string;
  instagramId: string | null;
  instagramUsername: string | null;
  accessTokenEncrypted: string | null;
}

export async function replaceMetaPages(tenantId: string, pages: NewMetaPage[]) {
  await prisma.$transaction([
    prisma.metaPage.deleteMany({ where: { tenantId } }),
    prisma.metaPage.createMany({
      data: pages.map((p) => ({ ...p, tenantId })),
    }),
  ]);
}

export function getMetaPage(tenantId: string, pageId: string) {
  return prisma.metaPage.findUnique({
    where: { tenantId_pageId: { tenantId, pageId } },
  });
}

export async function getMetaPageViews(tenantId: string): Promise<MetaPageView[]> {
  const [pages, facebook] = await Promise.all([
    prisma.metaPage.findMany({
      where: { tenantId },
      orderBy: { name: "asc" },
      select: { pageId: true, name: true, instagramUsername: true },
    }),
    prisma.socialAccount.findUnique({
      where: { tenantId_platform: { tenantId, platform: "FACEBOOK" } },
      select: { externalId: true },
    }),
  ]);
  return pages.map((p) => ({ ...p, selected: p.pageId === facebook?.externalId }));
}

export interface NewMetaAdAccount {
  demo: boolean;
  adAccountId: string;
  name: string;
  currency: string;
  active: boolean;
  accessTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
}

export async function replaceMetaAdAccounts(
  tenantId: string,
  accounts: NewMetaAdAccount[],
) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { metaAdAccountId: true },
  });
  // Keep the previous choice across reconnects; otherwise pick the first usable account.
  const selected =
    accounts.find((a) => a.adAccountId === tenant?.metaAdAccountId) ??
    accounts.find((a) => a.active);
  await prisma.$transaction([
    prisma.metaAdAccount.deleteMany({ where: { tenantId } }),
    prisma.metaAdAccount.createMany({
      data: accounts.map((a) => ({ ...a, tenantId })),
    }),
    prisma.tenant.update({
      where: { id: tenantId },
      data: { metaAdAccountId: selected?.adAccountId ?? null },
    }),
  ]);
}

export function getMetaAdAccount(tenantId: string, adAccountId: string) {
  return prisma.metaAdAccount.findUnique({
    where: { tenantId_adAccountId: { tenantId, adAccountId } },
  });
}

export function setSelectedMetaAdAccount(tenantId: string, adAccountId: string) {
  return prisma.tenant.update({
    where: { id: tenantId },
    data: { metaAdAccountId: adAccountId },
  });
}

export async function getMetaAdAccountViews(
  tenantId: string,
): Promise<MetaAdAccountView[]> {
  const [accounts, tenant] = await Promise.all([
    prisma.metaAdAccount.findMany({
      where: { tenantId },
      orderBy: { name: "asc" },
      select: {
        adAccountId: true,
        name: true,
        active: true,
        demo: true,
      },
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { metaAdAccountId: true },
    }),
  ]);
  return accounts.map((a) => ({
    ...a,
    selected: a.adAccountId === tenant?.metaAdAccountId,
  }));
}

export function updateSocialAccountToken(
  id: string,
  data: { accessTokenEncrypted: string; tokenExpiresAt: Date },
) {
  return prisma.socialAccount.update({ where: { id }, data });
}

export function createPublication(data: {
  campaignId: string;
  platform: OrganicPlatform;
  status: PublicationStatus;
  demo: boolean;
  accountName: string;
  textVariant: Variant;
  imageVariant: Variant;
  externalId?: string | null;
  permalink?: string | null;
  error?: string | null;
}) {
  return prisma.publication.create({ data });
}

export function toPublicationView(p: Publication): PublicationView {
  return {
    id: p.id,
    platform: p.platform as PublishPlatform,
    status: p.status,
    effectiveStatus: p.effectiveStatus,
    metaCampaignStatus: p.metaCampaignStatus,
    demo: p.demo,
    accountName: p.accountName,
    permalink: p.permalink,
    error: p.error,
    textVariant: p.textVariant,
    imageVariant: p.imageVariant,
    deliveryMode: p.deliveryMode,
    pausedAt: p.pausedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

export async function getLatestPublications(
  campaignId: string,
): Promise<PublicationView[]> {
  const rows = await prisma.publication.findMany({
    where: { campaignId, platform: { in: PUBLISH_PLATFORMS } },
    orderBy: { createdAt: "desc" },
  });
  const latest = new Map<string, PublicationView>();
  for (const row of rows) {
    if (!latest.has(row.platform)) {
      latest.set(row.platform, toPublicationView(row));
    }
  }
  return [...latest.values()];
}

export function getPostForPublish(
  tenantId: string,
  campaignId: string,
  platform: OrganicPlatform,
) {
  return prisma.post.findFirst({
    where: { campaignId, platform, chosen: true, campaign: { tenantId } },
    select: {
      variant: true,
      bodyText: true,
      hashtags: true,
      imageVariant: true,
      campaign: { select: { imageUrl: true, imageUrlB: true } },
    },
  });
}
