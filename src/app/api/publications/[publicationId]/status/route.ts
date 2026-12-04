import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { adStatusSchema } from "@/validators/campaignValidator";
import { setAdPublicationStatus } from "@/lib/publishing/metaAds";
import { handleRouteError } from "@/utils/handleRouteError";

/** Pauses or activates one ad (A/B permutation). */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ publicationId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { publicationId } = await params;
    const { status }: z.output<typeof adStatusSchema> = await validateJsonBody(
      req,
      adStatusSchema,
    );
    const publication = await setAdPublicationStatus(tenantId, publicationId, status);
    return NextResponse.json({ publication });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ändra annonsens status");
  }
}
