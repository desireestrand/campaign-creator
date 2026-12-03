import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { pauseAdPublication } from "@/lib/publishing/metaAds";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ publicationId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { publicationId } = await params;
    const publication = await pauseAdPublication(tenantId, publicationId);
    return NextResponse.json({ publication });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att pausa annonsen");
  }
}
