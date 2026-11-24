import "server-only";
import { prisma } from "./prisma";
import type {
  Awareness,
  Campaign,
  Platform,
  Post,
  Prisma,
} from "@prisma/client";
import { deleteUpload } from "@/lib/storage";

export function getCampaignsByTenant(tenantId: string) {
  return prisma.campaign.findMany({
    where: { tenantId },
    include: { posts: { orderBy: { platform: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
}

export function getCampaignById(tenantId: string, id: string) {
  return prisma.campaign.findFirst({
    where: { id, tenantId },
    include: { posts: { orderBy: { platform: "asc" } } },
  });
}

export function getCampaignForEditor(slug: string, id: string) {
  return prisma.campaign.findFirst({
    where: { id, tenant: { slug } },
    select: {
      id: true,
      title: true,
      imageUrl: true,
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
        orderBy: { platform: "asc" },
        select: {
          id: true,
          platform: true,
          headline: true,
          preheader: true,
          bodyText: true,
          hashtags: true,
          cta: true,
          link: true,
          editedImageUrl: true,
          editorState: true,
        },
      },
    },
  });
}

export interface NewPost {
  platform: Platform;
  headline?: string | null;
  preheader?: string | null;
  bodyText: string;
  hashtags?: string | null;
  cta?: string | null;
  link?: string | null;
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
  posts: NewPost[];
}

export function createCampaign({
  tenantId,
  createdById,
  title,
  prompt,
  awareness,
  imageStyle,
  ctaLink,
  imageUrl,
  posts,
}: NewCampaign) {
  return prisma.campaign.create({
    data: {
      tenantId,
      createdById,
      title,
      prompt,
      awareness,
      imageStyle,
      ctaLink,
      imageUrl,
      posts: {
        create: posts.map(
          ({
            platform,
            headline,
            preheader,
            bodyText,
            hashtags,
            cta,
            link,
          }) => ({
            platform,
            headline,
            preheader: preheader || null,
            bodyText,
            hashtags,
            cta,
            link: link || null,
          }),
        ),
      },
    },
    include: { posts: { orderBy: { platform: "asc" } } },
  });
}

export async function replaceCampaignImage(
  campaign: Pick<Campaign, "id" | "imageUrl">,
  imageUrl: string,
) {
  const updated = await prisma.campaign
    .update({
      where: { id: campaign.id },
      data: { imageUrl },
    })
    .catch(async (error) => {
      if (imageUrl !== campaign.imageUrl) await deleteUpload(imageUrl);
      throw error;
    });

  if (imageUrl !== campaign.imageUrl) await deleteUpload(campaign.imageUrl);
  return updated;
}

export async function deleteCampaignById(
  campaign: Pick<Campaign, "id" | "imageUrl"> & {
    posts?: Pick<Post, "editedImageUrl">[];
  },
) {
  await deleteUpload(campaign.imageUrl);
  for (const post of campaign.posts || []) {
    await deleteUpload(post.editedImageUrl);
  }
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
      ctaLink: true,
      tenant: { select: { name: true, website: true, brandColors: true } },
      posts: {
        orderBy: { platform: "asc" },
        select: {
          platform: true,
          headline: true,
          preheader: true,
          bodyText: true,
          hashtags: true,
          cta: true,
          link: true,
          editedImageUrl: true,
        },
      },
    },
  });
}

export async function updatePostById(
  tenantId: string,
  postId: string,
  fields: Omit<Prisma.PostUpdateInput, "editedImageUrl"> & {
    editedImageUrl?: string | null;
  },
) {
  const post = await prisma.post.findFirst({
    where: { id: postId, campaign: { tenantId } },
    select: { id: true, editedImageUrl: true },
  });
  if (!post) return null;

  const updated = await prisma.post.update({
    where: { id: postId },
    data: fields,
  });

  if (
    fields.editedImageUrl &&
    post.editedImageUrl &&
    fields.editedImageUrl !== post.editedImageUrl
  ) {
    await deleteUpload(post.editedImageUrl);
  }

  return updated;
}
