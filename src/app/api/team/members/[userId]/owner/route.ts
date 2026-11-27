import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { transferOwnership } from "@/database/tenants";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ userId: string }> };

export async function POST(req: NextRequest, { params }: Context) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan överlåta ägarskapet");
    }

    const { userId } = await params;
    if (!(await transferOwnership(tenantId, userId))) {
      throw notFound("Medlemmen hittades inte", "MEMBER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att överlåta ägarskapet",
    );
  }
}
