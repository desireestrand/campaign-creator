import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { workspaceProfileSchema } from "@/validators/profileValidator";
import { updateTenantProfile } from "@/database/tenants";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    const { tenantId } = await requireTenantUser();
    const data = await validateJsonBody(req, workspaceProfileSchema);

    const profile = await updateTenantProfile(tenantId, data);
    return NextResponse.json({ profile });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara varumärkesprofilen",
    );
  }
}
