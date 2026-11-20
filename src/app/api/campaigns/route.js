import { NextResponse } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { campaignCreateSchema } from "@/validators/campaignValidator";
import {
  generateCampaignCopy,
  generateCampaignImage,
  isRetryableAiError,
} from "@/lib/gemini";
import { saveTenantImage } from "@/lib/storage";
import { AWARENESS, FRAMEWORKS, pick } from "@/lib/campaignOptions";
import { createCampaign, getCampaignsByTenant } from "@/database/campaigns";
import { getTenantCampaignDefaults } from "@/database/tenants";
import { withBrandColors } from "@/lib/brandProfile";
import { AppError } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function GET(req) {
  try {
    const { tenantId } = await requireTenantUser();
    const campaigns = await getCampaignsByTenant(tenantId);
    return NextResponse.json(campaigns);
  } catch (error) {
    return handleRouteError(req, error, "Failed to fetch campaigns");
  }
}

export async function POST(req) {
  try {
    const { user, tenantId } = await requireTenantUser();
    const data = await validateJsonBody(req, campaignCreateSchema);
    const defaults = await getTenantCampaignDefaults(tenantId);
    const { brandColors, targetAudience, toneOfVoice, website } = defaults;
    const override = (key) =>
      data[key] !== undefined ? data[key] : defaults[key];
    const brandDescription = override("brandDescription");
    const forbiddenWords = override("forbiddenWords");
    const preferredCtaStyle = override("preferredCtaStyle");
    const smsLink = website?.replace(/^https?:\/\//i, "").replace(/\/$/, "");

    const brief = {
      orgName: data.orgName,
      description: data.description,
      targetGroup: data.targetGroup,
      goal: data.goal ?? "",
      tone: data.tonality ?? "",
      framework: pick(FRAMEWORKS, data.framework),
      awareness: pick(AWARENESS, data.awareness),
      imageStyle: data.imageStyle ?? "",
      brandColors,
      smsLink,
      website,
      brandDescription,
      brandAudience: targetAudience,
      brandTone: toneOfVoice,
      forbiddenWords,
      preferredCtaStyle,
    };

    let generated;
    try {
      generated = await generateCampaignCopy(brief);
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

    let imageUrl = null;
    try {
      const imageBuffer = await generateCampaignImage(
        withBrandColors(
          generated.imagePrompt ||
            `${data.orgName} ${data.description} marketing photo`,
          brandColors,
        ),
      );
      if (imageBuffer) {
        imageUrl = await saveTenantImage(tenantId, imageBuffer, "png");
      }
    } catch (imgError) {
      console.warn("[campaigns] Image generation skipped:", imgError);
    }

    const campaign = await createCampaign({
      tenantId,
      createdById: user.id,
      orgName: data.orgName,
      tonality: brief.tone,
      targetGroup: data.targetGroup,
      description: data.description,
      imageUrl,
      posts: generated.posts.map((p) =>
        p.platform === "SMS" ? { ...p, link: smsLink } : p,
      ),
    });

    return NextResponse.json({ campaign }, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att generera kampanjen");
  }
}
