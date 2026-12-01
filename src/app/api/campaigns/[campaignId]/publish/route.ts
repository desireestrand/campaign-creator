import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { publishSchema } from "@/validators/campaignValidator";
import { publishCampaignPost } from "@/lib/publishing/publish";
import { handleRouteError } from "@/utils/handleRouteError";

// Image conversion, upload and Meta processing polls. Vercel's default limit can cut it off. 300 s is the Hobby
// max with Fluid Compute; without it the max is 60, so lower this then.
export const maxDuration = 300;

/** Publishes the campaign's saved, chosen post to the connected account. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;
    const { platform }: z.output<typeof publishSchema> =
      await validateJsonBody(req, publishSchema);

    const publication = await publishCampaignPost(
      tenantId,
      campaignId,
      platform,
    );
    return NextResponse.json({ publication });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att publicera inlägget");
  }
}
