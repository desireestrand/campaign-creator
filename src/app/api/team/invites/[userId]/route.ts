import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { revokeInvite } from "@/database/invites";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ userId: string }> };

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan återkalla inbjudningar");
    }
    const { userId } = await params;

    if (!(await revokeInvite(tenantId, userId))) {
      throw notFound("Inbjudan hittades inte", "INVITE_NOT_FOUND");
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att återkalla inbjudan");
  }
}
