import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { adTestStatusSchema } from "@/validators/campaignValidator";
import { setAdTestCampaignStatus } from "@/lib/publishing/metaAds";
import { handleRouteError } from "@/utils/handleRouteError";

/** Starts or pauses the Meta campaign behind one A/B test. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;
    const { adTestId, status }: z.output<typeof adTestStatusSchema> =
      await validateJsonBody(req, adTestStatusSchema);
    const publications = await setAdTestCampaignStatus(
      tenantId,
      campaignId,
      adTestId,
      status,
    );
    return NextResponse.json({ publications });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ändra kampanjens status");
  }
}
