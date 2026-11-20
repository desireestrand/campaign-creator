import { NextResponse } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { revokeInvite } from "@/database/invites";
import { forbidden } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function DELETE(req, { params }) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan återkalla inbjudningar");
    }
    const { inviteId } = await params;

    await revokeInvite(tenantId, inviteId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att återkalla inbjudan");
  }
}
