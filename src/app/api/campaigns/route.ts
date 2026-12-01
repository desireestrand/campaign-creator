import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { campaignCreateSchema } from "@/validators/campaignValidator";
import {
  generateCampaignCopy,
  generateCampaignImage,
  isRetryableAiError,
  type CampaignBrief,
  type GeneratedCampaign,
} from "@/lib/ai/campaignAi";
import { resolveAiConfig } from "@/lib/ai/config";
import { saveTenantImage } from "@/lib/storage";
import { AWARENESS } from "@/lib/campaignOptions";
import { createCampaign, getCampaignsByTenant } from "@/database/campaigns";
import { getTenantCampaignDefaults } from "@/database/tenants";
import { getAppSettings } from "@/database/settings";
import { withBrandColors } from "@/lib/brandProfile";
import { AppError } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

// Copy plus two images in parallel. Vercel's default limit can cut it off. 300 s is the Hobby
// max with Fluid Compute; without it the max is 60, so lower this then.
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  try {
    const { tenantId } = await requireTenantUser();
    const campaigns = await getCampaignsByTenant(tenantId);
    return NextResponse.json(campaigns);
  } catch (error) {
    return handleRouteError(req, error, "Failed to fetch campaigns");
  }
}

export async function POST(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    const data: z.output<typeof campaignCreateSchema> = await validateJsonBody(
      req,
      campaignCreateSchema,
    );
    const { awareness } = data;
    const [brand, { promptKeywords }, aiConfig] = await Promise.all([
      getTenantCampaignDefaults(tenantId),
      getAppSettings(),
      resolveAiConfig(tenantId),
    ]);
    const { brandColors, website } = brand;
    const smsLink = (data.ctaLink || website)
      ?.replace(/^https?:\/\//i, "")
      .replace(/\/$/, "");

    const brief: CampaignBrief = {
      brandName: brand.name,
      prompt: data.prompt,
      awareness: AWARENESS[awareness],
      imageStyle: data.imageStyle ?? "",
      ctaLink: data.ctaLink,
      brandColors,
      platforms: brand.platforms,
      smsLink,
      website,
      brandDescription: brand.brandDescription,
      brandAudience: brand.targetAudience,
      brandTone: brand.toneOfVoice,
      forbiddenWords: brand.forbiddenWords,
      preferredCtaStyle: brand.preferredCtaStyle,
      promptKeywords,
    };

    let generated: GeneratedCampaign;
    try {
      generated = await generateCampaignCopy(brief, aiConfig);
    } catch (aiError) {
      if (isRetryableAiError(aiError)) {
        throw new AppError(
          503,
          "AI_OVERLOADED",
          "AI-tjänsten är tillfälligt överbelastad. Försök igen om en stund.",
        );
      }
      throw aiError;
    }

    const fallbackPrompt = `${brand.name} ${data.prompt.slice(0, 300)} marketing photo`;
    const [imageUrl, imageUrlB] = await Promise.all(
      generated.imagePrompts.map(async (prompt, i) => {
        try {
          const imageBuffer = await generateCampaignImage(
            withBrandColors(prompt || fallbackPrompt, brandColors),
            aiConfig,
            {
              seed: i === 0 ? undefined : Math.floor(Math.random() * 1_000_000),
            },
          );
          return imageBuffer
            ? await saveTenantImage(tenantId, imageBuffer, "png")
            : null;
        } catch (imgError) {
          console.warn(`[campaigns] Image ${i ? "B" : "A"} skipped:`, imgError);
          return null;
        }
      }),
    );

    const campaign = await createCampaign({
      tenantId,
      createdById: user.id,
      title:
        generated.title?.trim().slice(0, 120) ||
        data.prompt.split("\n")[0].slice(0, 60),
      prompt: data.prompt,
      awareness,
      imageStyle: data.imageStyle,
      ctaLink: data.ctaLink,
      imageUrl,
      imageUrlB,
      posts: generated.posts.map(({ platform, A, B }) => ({
        platform,
        link: platform === "SMS" ? smsLink : null,
        versions: { A, B },
      })),
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att generera kampanjen");
  }
}
