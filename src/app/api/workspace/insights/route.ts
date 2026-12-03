import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { syncInsights } from "@/lib/publishing/insights";
import { handleRouteError } from "@/utils/handleRouteError";

export const maxDuration = 120;

/** Workspace-wide sync for the Statistik page: every publication with its newest snapshot. */
export async function GET(req: NextRequest) {
  try {
    const { tenantId } = await requireTenantUser();
    const publications = await syncInsights({ tenantId });
    return NextResponse.json({ publications });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att hämta statistiken");
  }
}
