import { NextResponse } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { createInviteSchema } from "@/validators/teamValidator";
import { createInvite } from "@/database/invites";
import { isWorkspaceMember, tenantExists } from "@/database/tenants";
import { badRequest, forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan bjuda in medlemmar");
    }
    const { email } = await validateJsonBody(req, createInviteSchema);

    if (await isWorkspaceMember(tenantId, email)) {
      throw badRequest(
        "Personen är redan medlem i arbetsytan",
        "ALREADY_MEMBER",
      );
    }
    if (!(await tenantExists(tenantId))) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }

    const invite = await createInvite(tenantId, email);
    return NextResponse.json({ invite }, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skapa inbjudan");
  }
}
