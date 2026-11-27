import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { createInviteSchema } from "@/validators/teamValidator";
import { createInvite } from "@/database/invites";
import { tenantExists } from "@/database/tenants";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan bjuda in medlemmar");
    }
    const { email } = await validateJsonBody(req, createInviteSchema);

    if (!(await tenantExists(tenantId))) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }

    const result = await createInvite(tenantId, email);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skapa inbjudan");
  }
}
