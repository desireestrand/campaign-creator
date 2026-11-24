import { NextResponse, type NextRequest } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { removeTenantMember } from "@/database/tenants";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ tenantId: string; userId: string }> };

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    await requireSuperAdminUser();
    const { tenantId, userId } = await params;

    if (!(await removeTenantMember(tenantId, userId))) {
      throw notFound("Användaren hittades inte", "MEMBER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ta bort användaren");
  }
}