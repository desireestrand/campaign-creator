import "server-only";
import type { Platform, PublicationStatus } from "@prisma/client";
import { prisma } from "./prisma";
import {
  PUBLISH_PLATFORMS,
  type MetaPageView,
  type PublicationView,
  type PublishPlatform,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import { parseHandles } from "@/validators/profileValidator";

export async function getSocialAccountViews(
  tenantId: string,
): Promise<SocialAccountView[]> {
  const rows = await prisma.socialAccount.findMany({
    where: { tenantId },
    select: { platform: true, name: true, demo: true, tokenExpiresAt: true },
  });
  return PUBLISH_PLATFORMS.flatMap((platform) => {
    const row = rows.find((r) => r.platform === platform);
    return row
      ? [
          {
            platform,
            name: row.name,
            demo: row.demo,
            tokenExpiresAt: row.tokenExpiresAt?.toISOString() ?? null,
          },
        ]
      : [];
  });
}

/** Name and profile handles, used to name demo accounts. */
export async function getTenantIdentity(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true, slug: true, handles: true },
  });
  return tenant && { ...tenant, handles: parseHandles(tenant.handles) };
}

export function getSocialAccount(tenantId: string, platform: PublishPlatform) {
  return prisma.socialAccount.findUnique({
    where: { tenantId_platform: { tenantId, platform } },
  });
}

export interface NewSocialAccount {
  platform: PublishPlatform;
  demo: boolean;
  externalId: string;
  name: string;
  accessTokenEncrypted: string | null;
  tokenExpiresAt: Date | null;
}

/** Replaces the accounts for the given platforms in one go. */
export async function replaceSocialAccounts(
  tenantId: string,
  platforms: PublishPlatform[],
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

/** Replaces the Pages offered by the latest Meta login (empty = disconnect). */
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

export function updateSocialAccountToken(
  id: string,
  data: { accessTokenEncrypted: string; tokenExpiresAt: Date },
) {
  return prisma.socialAccount.update({ where: { id }, data });
}

export function createPublication(data: {
  campaignId: string;
  platform: PublishPlatform;
  status: PublicationStatus;
  demo: boolean;
  accountName: string;
  permalink?: string | null;
  error?: string | null;
}) {
  return prisma.publication.create({ data });
}

export function toPublicationView(p: {
  id: string;
  platform: Platform;
  status: PublicationStatus;
  demo: boolean;
  accountName: string;
  permalink: string | null;
  error: string | null;
  createdAt: Date;
}): PublicationView {
  return {
    id: p.id,
    // Publications are only created for publish platforms.
    platform: p.platform as PublishPlatform,
    status: p.status,
    demo: p.demo,
    accountName: p.accountName,
    permalink: p.permalink,
    error: p.error,
    createdAt: p.createdAt.toISOString(),
  };
}

/** The latest publish attempt per platform for a campaign. */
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

/** What gets published: the chosen text version and its image. */
export function getPostForPublish(
  tenantId: string,
  campaignId: string,
  platform: PublishPlatform,
) {
  return prisma.post.findFirst({
    where: { campaignId, platform, chosen: true, campaign: { tenantId } },
    select: {
      bodyText: true,
      hashtags: true,
      imageVariant: true,
      campaign: { select: { imageUrl: true, imageUrlB: true } },
    },
  });
}
