import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import type { Variant } from "@prisma/client";
import {
  MAX_UPLOAD_BYTES,
  regenerateImageSchema,
  variantSchema,
} from "@/validators/campaignValidator";
import { generateCampaignImage } from "@/lib/ai/campaignAi";
import { resolveAiConfig } from "@/lib/ai/config";
import { IMAGE_TYPES, saveTenantImage } from "@/lib/storage";
import { getCampaignById, replaceCampaignImage } from "@/database/campaigns";
import { getTenantBrandColors } from "@/database/tenants";
import { withBrandColors } from "@/lib/brandProfile";
import { AppError, badRequest, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

// Image generation. Vercel's default limit can cut it off. 300 s is the Hobby
// max with Fluid Compute; without it the max is 60, so lower this then.
export const maxDuration = 300;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;

    const campaign = await getCampaignById(tenantId, campaignId);
    if (!campaign) throw notFound("Kampanjen hittades inte");

    let imageUrl: string;
    let slot: Variant;
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      let formData;
      try {
        formData = await req.formData();
      } catch {
        throw badRequest("Ogiltig formulärförfrågan");
      }

      const parsedSlot = variantSchema.safeParse(formData.get("slot") ?? "A");
      if (!parsedSlot.success) throw badRequest("Ogiltigt bildalternativ");
      slot = parsedSlot.data;

      const file = formData.get("file");
      if (!(file instanceof File)) {
        throw badRequest("Ingen bildfil skickades");
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        throw badRequest("Bildfilen får vara högst 10 MB");
      }

      const ext = IMAGE_TYPES[file.type as keyof typeof IMAGE_TYPES];
      if (!ext) {
        throw badRequest("Endast JPG-, PNG- och WEBP-bilder stöds");
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      imageUrl = await saveTenantImage(tenantId, buffer, ext);
    } else if (contentType.includes("application/json")) {
      const body: z.output<typeof regenerateImageSchema> =
        await validateJsonBody(req, regenerateImageSchema);
      const customPrompt = body.prompt;
      slot = body.slot;
      const prompt =
        customPrompt ||
        `${campaign.title}. ${campaign.prompt.slice(0, 300)}. ${campaign.imageStyle ?? "Clean modern marketing photograph"}`;

      const [brandColors, aiConfig] = await Promise.all([
        getTenantBrandColors(tenantId),
        resolveAiConfig(tenantId),
      ]);
      const imageBuffer = await generateCampaignImage(
        withBrandColors(prompt, brandColors),
        aiConfig,
        { seed: Math.floor(Math.random() * 1_000_000), timeoutMs: 15_000 },
      );
      if (!imageBuffer) {
        throw new AppError(
          502,
          "IMAGE_GENERATION_FAILED",
          "AI-bildtjänsten är överbelastad just nu. Försök igen.",
        );
      }

      imageUrl = await saveTenantImage(tenantId, imageBuffer, "png");
    } else {
      throw badRequest("Content-Type stöds inte");
    }

    const saved = await replaceCampaignImage(campaign, imageUrl, slot);
    return NextResponse.json({ imageUrl: saved, slot });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att uppdatera kampanjbilden",
    );
  }
}
