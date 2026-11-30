import "server-only";
import { prisma } from "./prisma";
import type { Awareness, Campaign, Platform, Variant } from "@prisma/client";
import { deleteUpload } from "@/lib/storage";
import { parseHandles } from "@/validators/profileValidator";

const chosenPosts = {
  where: { chosen: true },
  orderBy: { platform: "asc" },
} as const;

export function getCampaignsByTenant(tenantId: string) {
  return prisma.campaign.findMany({
    where: { tenantId },
    include: { posts: chosenPosts },
    orderBy: { createdAt: "desc" },
  });
}

export function getCampaignById(tenantId: string, id: string) {
  return prisma.campaign.findFirst({
    where: { id, tenantId },
    include: { posts: chosenPosts },
  });
}

export async function getCampaignForEditor(slug: string, id: string) {
  const campaign = await prisma.campaign.findFirst({
    where: { id, tenant: { slug } },
    select: {
      id: true,
      title: true,
      imageUrl: true,
      imageUrlB: true,
      ctaLink: true,
      tenant: {
        select: {
          name: true,
          avatarUrl: true,
          website: true,
          senderEmail: true,
          handles: true,
          brandColors: true,
        },
      },
      posts: {
        orderBy: [{ platform: "asc" }, { variant: "asc" }],
        select: {
          id: true,
          platform: true,
          variant: true,
          chosen: true,
          headline: true,
          preheader: true,
          description: true,
          bodyText: true,
          hashtags: true,
          cta: true,
          link: true,
          imageVariant: true,
        },
      },
    },
  });
  if (!campaign) return null;

  const platforms = [...new Set(campaign.posts.map((p) => p.platform))];
  const channels = platforms.map((platform) => {
    const rows = campaign.posts.filter((p) => p.platform === platform);
    const chosen = rows.find((r) => r.chosen) ?? rows[0];
    return {
      id: chosen.id,
      platform,
      headline: chosen.headline,
      preheader: chosen.preheader,
      description: chosen.description,
      bodyText: chosen.bodyText,
      hashtags: chosen.hashtags,
      cta: chosen.cta,
      link: chosen.link,
      textVariant: chosen.variant,
      imageVariant: chosen.imageVariant,
      versions: rows.map(
        ({
          variant,
          headline,
          preheader,
          description,
          bodyText,
          hashtags,
          cta,
        }) => ({
          variant,
          headline,
          preheader,
          description,
          bodyText,
          hashtags,
          cta,
        }),
      ),
    };
  });

  return {
    ...campaign,
    posts: channels,
    tenant: {
      ...campaign.tenant,
      handles: parseHandles(campaign.tenant.handles),
    },
  };
}

export interface PostVersionText {
  headline?: string | null;
  preheader?: string | null;
  description?: string | null;
  bodyText: string;
  hashtags?: string | null;
  cta?: string | null;
}

export interface NewPost {
  platform: Platform;
  link?: string | null;
  versions: { A: PostVersionText; B?: PostVersionText };
}

export interface NewCampaign {
  tenantId: string;
  createdById: string;
  title: string;
  prompt: string;
  awareness: Awareness;
  imageStyle: string | null;
  ctaLink: string | null;
  imageUrl: string | null;
  imageUrlB: string | null;
  posts: NewPost[];
}

function versionData(v: PostVersionText) {
  return {
    headline: v.headline || null,
    preheader: v.preheader || null,
    description: v.description || null,
    bodyText: v.bodyText,
    hashtags: v.hashtags || null,
    cta: v.cta || null,
  };
}

const VARIANTS = ["A", "B"] as const;

export function createCampaign({ posts, ...campaign }: NewCampaign) {
  return prisma.campaign.create({
    data: {
      ...campaign,
      posts: {
        create: posts.flatMap(({ platform, link, versions }) =>
          VARIANTS.flatMap((variant) => {
            const v = versions[variant];
            return v
              ? [
                  {
                    platform,
                    variant,
                    chosen: variant === "A",
                    link: link || null,
                    ...versionData(v),
                  },
                ]
              : [];
          }),
        ),
      },
    },
    include: { posts: chosenPosts },
  });
}

export async function replaceCampaignImage(
  campaign: Pick<Campaign, "id" | "imageUrl" | "imageUrlB">,
  imageUrl: string,
  slot: Variant,
) {
  const field = slot === "A" ? "imageUrl" : "imageUrlB";
  const previous = campaign[field];
  const updated = await prisma.campaign
    .update({ where: { id: campaign.id }, data: { [field]: imageUrl } })
    .catch(async (error) => {
      if (imageUrl !== previous) await deleteUpload(imageUrl);
      throw error;
    });

  if (imageUrl !== previous) await deleteUpload(previous);
  return updated[field];
}

export async function deleteCampaignById(
  campaign: Pick<Campaign, "id" | "imageUrl" | "imageUrlB">,
) {
  await Promise.all([
    deleteUpload(campaign.imageUrl),
    deleteUpload(campaign.imageUrlB),
  ]);
  await prisma.campaign.delete({ where: { id: campaign.id } });
}

export function getPostForRewrite(tenantId: string, postId: string) {
  return prisma.post.findFirst({
    where: { id: postId, campaign: { tenantId } },
    select: {
      id: true,
      platform: true,
      headline: true,
      preheader: true,
      description: true,
      bodyText: true,
      hashtags: true,
      cta: true,
      link: true,
      campaign: {
        select: {
          prompt: true,
          tenant: {
            select: {
              name: true,
              brandDescription: true,
              toneOfVoice: true,
              forbiddenWords: true,
              preferredCtaStyle: true,
            },
          },
        },
      },
    },
  });
}

export function getCampaignForExport(tenantId: string, id: string) {
  return prisma.campaign.findFirst({
    where: { id, tenantId },
    select: {
      id: true,
      title: true,
      imageUrl: true,
      imageUrlB: true,
      ctaLink: true,
      tenant: { select: { name: true, website: true, brandColors: true } },
      posts: {
        ...chosenPosts,
        select: {
          platform: true,
          headline: true,
          preheader: true,
          description: true,
          bodyText: true,
          hashtags: true,
          cta: true,
          link: true,
          imageVariant: true,
        },
      },
    },
  });
}

export interface PostSave {
  link?: string | null;
  textVariant: Variant;
  imageVariant: Variant;
  versions: { A: PostVersionText; B?: PostVersionText };
}

export async function saveChannelByPostId(
  tenantId: string,
  postId: string,
  { link, textVariant, imageVariant, versions }: PostSave,
) {
  const post = await prisma.post.findFirst({
    where: { id: postId, campaign: { tenantId } },
    select: { campaignId: true, platform: true },
  });
  if (!post) return null;

  const { campaignId, platform } = post;
  const chosenVariant = versions[textVariant] ? textVariant : "A";
  const writes = VARIANTS.flatMap((variant) => {
    const v = versions[variant];
    if (!v) return [];
    const data = {
      ...versionData(v),
      link: link || null,
      imageVariant,
      chosen: variant === chosenVariant,
    };
    return [
      prisma.post.upsert({
        where: {
          campaignId_platform_variant: { campaignId, platform, variant },
        },
        create: { campaignId, platform, variant, ...data },
        update: data,
      }),
    ];
  });

  const rows = await prisma.$transaction(writes);
  return rows.find((r) => r.chosen) ?? null;
}

export interface DailyCampaignStat {
  date: string;
  label: string;
  count: number;
}

export async function getWeeklyCampaignStats(): Promise<DailyCampaignStat[]> {
  const days = 7;
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  const campaigns = await prisma.campaign.findMany({
    where: { createdAt: { gte: start } },
    select: { createdAt: true },
  });

  const toDayKey = (d: Date) =>
    d.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });

  const counts = new Map<string, number>();
  for (const c of campaigns) {
    const key = toDayKey(c.createdAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const result: DailyCampaignStat[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = toDayKey(d);
    const weekday = d.toLocaleDateString("sv-SE", {
      weekday: "short",
      timeZone: "Europe/Stockholm",
    });
    const dayMonth = d.toLocaleDateString("sv-SE", {
      day: "numeric",
      month: "numeric",
      timeZone: "Europe/Stockholm",
    });
    result.push({
      date: key,
      label: `${weekday.replace(".", "")} ${dayMonth}`,
      count: counts.get(key) ?? 0,
    });
  }

  return result;
}

export async function getCampaignTitle(slug: string, id: string) {
  const campaign = await prisma.campaign.findFirst({
    where: { id, tenant: { slug } },
    select: { title: true },
  });
  return campaign?.title ?? null;
}
