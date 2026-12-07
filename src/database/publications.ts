import "server-only";
import type { AdDeliveryMode, Prisma, PublicationStatus, Variant } from "@prisma/client";
import { prisma } from "./prisma";
import { PUBLISH_PLATFORMS } from "@/lib/publishing/channels";

export function getCampaignForAds(tenantId: string, campaignId: string) {
  return prisma.campaign.findFirst({
    where: { id: campaignId, tenantId },
    select: {
      id: true,
      title: true,
      ctaLink: true,
      imageUrl: true,
      imageUrlB: true,
      tenant: { select: { website: true } },
      posts: {
        where: { platform: "META_ADS" },
        select: {
          variant: true,
          headline: true,
          description: true,
          bodyText: true,
          cta: true,
          link: true,
        },
      },
    },
  });
}

export interface NewAdPublication {
  campaignId: string;
  demo: boolean;
  status: PublicationStatus;
  accountName: string;
  accountExternalId: string;
  externalId: string;
  adSetId: string | null;
  adTestId: string;
  metaCampaignId: string | null;
  metaCampaignStatus: string | null;
  effectiveStatus: string;
  permalink: string | null;
  textVariant: Variant;
  imageVariant: Variant;
  deliveryMode: AdDeliveryMode;
  scheduledFor: Date | null;
  endsAt: Date | null;
}

export function createAdPublications(rows: NewAdPublication[]) {
  return prisma.$transaction(
    rows.map((row) =>
      prisma.publication.create({
        data: {
          ...row,
          platform: "META_ADS",
          ...(row.status === "PAUSED" && { pausedAt: new Date() }),
        },
      }),
    ),
  );
}

export function createFailedAdPublication(data: {
  campaignId: string;
  demo: boolean;
  accountName: string;
  accountExternalId: string;
  deliveryMode: AdDeliveryMode;
  /** Set when the Meta campaign could not be removed after the failure. */
  metaCampaignId: string | null;
  error: string;
}) {
  return prisma.publication.create({
    data: { ...data, platform: "META_ADS", status: "FAILED" },
  });
}

/** Live ads of a campaign that can still spend: the ad is active and its Meta campaign isn't paused. */
export async function hasRunningAds(tenantId: string, campaignId: string) {
  const count = await prisma.publication.count({
    where: {
      campaignId,
      campaign: { tenantId },
      platform: "META_ADS",
      demo: false,
      status: "PUBLISHED",
      OR: [{ metaCampaignStatus: null }, { metaCampaignStatus: { not: "PAUSED" } }],
    },
  });
  return count > 0;
}

/** Meta campaign ids of a workspace's live ads that can still spend. */
export async function getRunningMetaCampaignIds(tenantId: string) {
  const rows = await prisma.publication.findMany({
    where: {
      campaign: { tenantId },
      platform: "META_ADS",
      demo: false,
      status: "PUBLISHED",
      metaCampaignId: { not: null },
      OR: [{ metaCampaignStatus: null }, { metaCampaignStatus: { not: "PAUSED" } }],
    },
    distinct: ["metaCampaignId"],
    select: { metaCampaignId: true },
  });
  return rows.flatMap((r) => (r.metaCampaignId ? [r.metaCampaignId] : []));
}

export function markMetaCampaignPaused(tenantId: string, metaCampaignId: string) {
  return prisma.publication.updateMany({
    where: { campaign: { tenantId }, metaCampaignId },
    data: { metaCampaignStatus: "PAUSED", effectiveStatus: "CAMPAIGN_PAUSED" },
  });
}

export function getPublicationForTenant(tenantId: string, id: string) {
  return prisma.publication.findFirst({
    where: { id, campaign: { tenantId } },
  });
}

export function getAdTestPublications(
  tenantId: string,
  campaignId: string,
  adTestId: string,
) {
  return prisma.publication.findMany({
    where: {
      campaignId,
      adTestId,
      campaign: { tenantId },
      platform: "META_ADS",
      status: { not: "FAILED" },
    },
  });
}

export function updateAdStatus(
  current: { id: string; status: PublicationStatus },
  next: {
    status: PublicationStatus;
    effectiveStatus: string | null;
    metaCampaignStatus?: string | null;
  },
) {
  const changed = current.status !== next.status;
  return prisma.publication.update({
    where: { id: current.id },
    data: {
      ...next,
      ...(changed && {
        pausedAt: next.status === "PAUSED" ? new Date() : null,
        ...(next.status === "UNPUBLISHED" && { unpublishedAt: new Date() }),
      }),
    },
  });
}

export async function getMetaAdsTokenEncrypted(tenantId: string) {
  const account = await prisma.metaAdAccount.findFirst({
    // DEMO: skip demo ad accounts, they have no token.
    where: { tenantId, demo: false, accessTokenEncrypted: { not: null } },
    select: { accessTokenEncrypted: true },
  });
  return account?.accessTokenEncrypted ?? null;
}

/** Ids of the ad accounts the current Meta connection can reach. */
export async function getConnectedAdAccountIds(tenantId: string) {
  const accounts = await prisma.metaAdAccount.findMany({
    // DEMO: skip demo ad accounts, they have no token.
    where: { tenantId, demo: false, accessTokenEncrypted: { not: null } },
    select: { adAccountId: true },
  });
  return accounts.map((a) => a.adAccountId);
}

const insightsInclude = {
  campaign: {
    select: { id: true, title: true, imageUrl: true, imageUrlB: true },
  },
  stats: { orderBy: { recordedAt: "desc" }, take: 1 },
} satisfies Prisma.PublicationInclude;

export type PublicationWithLatestStat = Prisma.PublicationGetPayload<{
  include: typeof insightsInclude;
}>;

export function getPublicationsForInsights(where: {
  tenantId: string;
  campaignId?: string;
}): Promise<PublicationWithLatestStat[]> {
  return prisma.publication.findMany({
    where: {
      campaign: { tenantId: where.tenantId },
      ...(where.campaignId && { campaignId: where.campaignId }),
      platform: { in: PUBLISH_PLATFORMS },
      status: { not: "FAILED" },
    },
    orderBy: { createdAt: "desc" },
    include: insightsInclude,
  });
}

export interface StatValues {
  views: number;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  conversions: number;
  ctr: number;
}

export function createPublicationStats(
  rows: (StatValues & { publicationId: string })[],
) {
  return prisma.$transaction(
    rows.map((data) => prisma.publicationStat.create({ data })),
  );
}
