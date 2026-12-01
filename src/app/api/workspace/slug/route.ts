import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { slugRequestSchema } from "@/validators/authValidator";
import { requestTenantSlug } from "@/database/tenants";
import { forbidden } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

/** The owner requests a new subdomain; it waits for admin approval. */
export async function POST(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan byta subdomän");
    }
    const { slug } = await validateJsonBody(req, slugRequestSchema);
    return NextResponse.json(await requestTenantSlug(tenantId, slug));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skicka förfrågan");
  }
}
