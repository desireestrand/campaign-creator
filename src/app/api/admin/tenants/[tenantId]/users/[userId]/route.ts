import { NextResponse, type NextRequest } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { removeTenantMember, transferOwnership } from "@/database/tenants";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";
import { validateJsonBody } from "@/validators/validate";
import { memberRoleSchema } from "@/validators/adminValidator";

type Context = { params: Promise<{ tenantId: string; userId: string }> };

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    await requireSuperAdminUser();
    const { tenantId, userId } = await params;

    await validateJsonBody(req, memberRoleSchema);

    if (!(await transferOwnership(tenantId, userId))) {
      throw notFound("Användaren hittades inte", "MEMBER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att byta ägare");
  }
}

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
