import "server-only";
import type { AdDeliveryMode, Prisma, Variant } from "@prisma/client";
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
  accountName: string;
  externalId: string;
  adSetId: string | null;
  adTestId: string;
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
        data: { ...row, platform: "META_ADS", status: "PUBLISHED" },
      }),
    ),
  );
}

export function createFailedAdPublication(data: {
  campaignId: string;
  demo: boolean;
  accountName: string;
  deliveryMode: AdDeliveryMode;
  error: string;
}) {
  return prisma.publication.create({
    data: { ...data, platform: "META_ADS", status: "FAILED" },
  });
}

export function getPublicationForTenant(tenantId: string, id: string) {
  return prisma.publication.findFirst({
    where: { id, campaign: { tenantId } },
  });
}

export function markPublicationPaused(id: string) {
  return prisma.publication.update({
    where: { id },
    data: { status: "PAUSED", pausedAt: new Date() },
  });
}

/** The long-lived Meta user token stored with the tenant's (live) ad accounts. */
export async function getMetaAdsTokenEncrypted(tenantId: string) {
  const account = await prisma.metaAdAccount.findFirst({
    where: { tenantId, demo: false, accessTokenEncrypted: { not: null } },
    select: { accessTokenEncrypted: true },
  });
  return account?.accessTokenEncrypted ?? null;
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

/** Live or paused publications (and unpublished ones, for their history) with their newest snapshot. */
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
