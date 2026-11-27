import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { deleteCampaignById, getCampaignById } from "@/database/campaigns";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ campaignId: string }> };

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;

    const campaign = await getCampaignById(tenantId, campaignId);
    if (!campaign) throw notFound("Kampanjen hittades inte");

    return NextResponse.json(campaign);
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att hämta kampanjen");
  }
}

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;

    const campaign = await getCampaignById(tenantId, campaignId);
    if (!campaign) throw notFound("Kampanjen hittades inte");

    await deleteCampaignById(campaign);
    return NextResponse.json({ message: "Campaign deleted", success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera kampanjen");
  }
}
