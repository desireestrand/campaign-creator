import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { metaAdsSchema, publishSchema } from "@/validators/campaignValidator";
import { publishMetaAds } from "@/lib/publishing/metaAds";
import { publishCampaignPost } from "@/lib/publishing/publish";
import { handleRouteError } from "@/utils/handleRouteError";

export const maxDuration = 300;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;
    const { platform, metaAds }: z.output<typeof publishSchema> =
      await validateJsonBody(req, publishSchema);

    if (platform === "META_ADS") {
      // One publication per text × image permutation.
      const publications = await publishMetaAds(
        tenantId,
        campaignId,
        metaAds ?? metaAdsSchema.parse({}),
      );
      return NextResponse.json({ publication: publications[0], publications });
    }

    const publication = await publishCampaignPost(
      tenantId,
      campaignId,
      platform,
    );
    return NextResponse.json({ publication, publications: [publication] });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att publicera inlägget");
  }
}
