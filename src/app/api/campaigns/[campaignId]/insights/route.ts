import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { getCampaignById } from "@/database/campaigns";
import { syncInsights } from "@/lib/publishing/insights";
import { groupAdTests, summarizeAdTest } from "@/lib/publishing/insightsSummary";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export const maxDuration = 60;

/** Syncs the campaign's metrics (at most every 15 min per publication) and returns them with the latest A/B test. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;
    if (!(await getCampaignById(tenantId, campaignId))) {
      throw notFound("Kampanjen hittades inte");
    }
    const publications = await syncInsights({ tenantId, campaignId });
    const [latestTest] = groupAdTests(publications);
    return NextResponse.json({
      publications,
      adTest: latestTest ? summarizeAdTest(latestTest.publications) : null,
    });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att hämta statistiken");
  }
}
