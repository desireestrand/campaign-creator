import "server-only";
import { prisma } from "./prisma";
import { deleteUpload } from "@/lib/storage";

export function getCampaignsByTenant(tenantId) {
  return prisma.campaign.findMany({
    where: { tenantId },
    include: { posts: { orderBy: { platform: "asc" } } },
    orderBy: { createdAt: "desc" },
  });
}

export function getCampaignById(tenantId, id) {
  return prisma.campaign.findFirst({
    where: { id, tenantId },
    include: { posts: { orderBy: { platform: "asc" } } },
  });
}

export function getCampaignForEditor(slug, id) {
  return prisma.campaign.findFirst({
    where: { id, tenant: { slug } },
    select: {
      id: true,
      orgName: true,
      tonality: true,
      targetGroup: true,
      imageUrl: true,
      tenant: {
        select: {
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

export function createCampaign({
  tenantId,
  createdById,
  orgName,
  tonality,
  targetGroup,
  description,
  imageUrl,
  posts,
}) {
  return prisma.campaign.create({
    data: {
      tenantId,
      createdById,
      orgName,
      tonality,
      targetGroup,
      description,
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

export async function replaceCampaignImage(campaign, imageUrl) {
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

export async function deleteCampaignById(campaign) {
  await deleteUpload(campaign.imageUrl);
  for (const post of campaign.posts || []) {
    await deleteUpload(post.editedImageUrl);
  }
  await prisma.campaign.delete({ where: { id: campaign.id } });
}

export function getPostForRewrite(tenantId, postId) {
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
          orgName: true,
          tonality: true,
          targetGroup: true,
          description: true,
          tenant: {
            select: {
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

export function getCampaignForExport(tenantId, id) {
  return prisma.campaign.findFirst({
    where: { id, tenantId },
    select: {
      id: true,
      orgName: true,
      imageUrl: true,
      tenant: { select: { website: true } },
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

export async function updatePostById(tenantId, postId, fields) {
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
