import "server-only";
import sharp from "sharp";
import {
  createPublication,
  getPostForPublish,
  getSocialAccount,
  toPublicationView,
  updateSocialAccountToken,
} from "@/database/socialAccounts";
import { decryptSecret, encryptSecret } from "@/lib/ai/secrets";
import { resolveS3Config } from "@/lib/s3Storage";
import { readImage, saveTenantImage } from "@/lib/storage";
import { AppError, badRequest, notFound } from "@/utils/error";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  PLATFORM_PROVIDER,
  PROVIDER_LABELS,
  publishText,
  type PublicationView,
  type PublishPlatform,
} from "./channels";
import {
  publishFacebookPost,
  publishInstagramImage,
  type PublishResult,
} from "./meta";
import { publishThreadsPost, refreshThreadsToken } from "./threads";

type Account = NonNullable<Awaited<ReturnType<typeof getSocialAccount>>>;

/**
 * Meta downloads the image from a URL, so it must be public (S3), and
 * Instagram only accepts JPEG. Converts and stores a JPEG copy.
 */
async function publicJpegUrl(
  tenantId: string,
  imageUrl: string,
): Promise<string> {
  if (!(await resolveS3Config())) {
    throw badRequest(
      "Direktpublicering kräver S3-lagring, så att Meta kan hämta bilden från en publik adress.",
      "PUBLIC_STORAGE_REQUIRED",
    );
  }
  const image = await readImage(imageUrl);
  if (!image) throw notFound("Kampanjbilden kunde inte läsas");
  const jpeg = await sharp(image.data)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer();
  return saveTenantImage(tenantId, jpeg, "jpg");
}

async function accessToken(account: Account): Promise<string> {
  const token = decryptSecret(account.accessTokenEncrypted);
  if (!token) {
    throw new AppError(
      401,
      "SOCIAL_TOKEN_MISSING",
      "Kopplingen saknar behörighet. Anslut kontot igen under Inställningar.",
    );
  }
  if (account.platform !== "THREADS") return token;
  const refreshed = await refreshThreadsToken(token, account.tokenExpiresAt);
  if (!refreshed) return token;
  await updateSocialAccountToken(account.id, {
    accessTokenEncrypted: encryptSecret(refreshed.accessToken),
    tokenExpiresAt: refreshed.expiresAt,
  });
  return refreshed.accessToken;
}

async function publishLive(
  account: Account,
  tenantId: string,
  text: string,
  imageUrl: string | null,
): Promise<PublishResult> {
  const token = await accessToken(account);
  const publicImage = imageUrl && (await publicJpegUrl(tenantId, imageUrl));

  switch (account.platform as PublishPlatform) {
    case "INSTAGRAM":
      if (!publicImage) throw badRequest("Instagram kräver en bild");
      return publishInstagramImage({
        igUserId: account.externalId,
        accessToken: token,
        imageUrl: publicImage,
        caption: text,
      });
    case "FACEBOOK":
      return publishFacebookPost({
        pageId: account.externalId,
        accessToken: token,
        imageUrl: publicImage || null,
        text,
      });
    case "THREADS":
      return publishThreadsPost({
        userId: account.externalId,
        accessToken: token,
        imageUrl: publicImage || null,
        text,
      });
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Publishes the campaign's chosen post for a platform to the workspace's
 * connected account and logs the attempt. API failures are logged and
 * returned as a FAILED publication; setup problems throw.
 */
export async function publishCampaignPost(
  tenantId: string,
  campaignId: string,
  platform: PublishPlatform,
): Promise<PublicationView> {
  const account = await getSocialAccount(tenantId, platform);
  if (!account) {
    throw badRequest(
      `Inget ${PLATFORM_LABELS[platform]}-konto är anslutet. Anslut ${PROVIDER_LABELS[PLATFORM_PROVIDER[platform]]} under Inställningar.`,
      "SOCIAL_ACCOUNT_MISSING",
    );
  }
  const post = await getPostForPublish(tenantId, campaignId, platform);
  if (!post) throw notFound("Inlägget hittades inte");

  const text = publishText(post);
  const { imageUrl: imageA, imageUrlB: imageB } = post.campaign;
  const imageUrl = (post.imageVariant === "B" && imageB) || imageA;
  const base = { campaignId, platform, demo: account.demo, accountName: account.name };

  if (account.demo) {
    await sleep(900);
    return toPublicationView(
      await createPublication({ ...base, status: "PUBLISHED" }),
    );
  }

  try {
    const result = await publishLive(account, tenantId, text, imageUrl);
    return toPublicationView(
      await createPublication({ ...base, status: "PUBLISHED", ...result }),
    );
  } catch (error) {
    // Setup problems (no S3, expired token) aren't publish attempts.
    if (error instanceof AppError && error.code !== "META_API_ERROR") {
      throw error;
    }
    console.error(`[publish] ${platform} failed:`, error);
    return toPublicationView(
      await createPublication({
        ...base,
        status: "FAILED",
        error:
          error instanceof AppError
            ? error.message
            : "Publiceringen misslyckades",
      }),
    );
  }
}
