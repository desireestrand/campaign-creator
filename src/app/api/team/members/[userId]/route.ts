import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { removeTenantMember } from "@/database/tenants";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ userId: string }> };

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan ta bort medlemmar");
    }

    const { userId } = await params;
    if (!(await removeTenantMember(tenantId, userId))) {
      throw notFound("Medlemmen hittades inte", "MEMBER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ta bort medlemmen");
  }
}
