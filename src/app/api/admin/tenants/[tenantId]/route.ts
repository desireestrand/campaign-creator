import { NextResponse, type NextRequest } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import {
  tenantSlugActionSchema,
  type TenantSlugAction,
} from "@/validators/adminValidator";
import {
  assignTenantSlug,
  deleteTenantById,
  reviewTenantSlug,
  tenantExists,
} from "@/database/tenants";
import { badRequest, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ tenantId: string }> };

async function requireTenant(tenantId: string) {
  if (!(await tenantExists(tenantId))) {
    throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
  }
}

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    await requireSuperAdminUser();
    const { tenantId } = await params;
    const body: TenantSlugAction = await validateJsonBody(
      req,
      tenantSlugActionSchema,
    );
    await requireTenant(tenantId);

    if (body.action === "assign") {
      await assignTenantSlug(tenantId, body.slug);
    } else if (!(await reviewTenantSlug(tenantId, body.action))) {
      throw badRequest(
        "Arbetsytan har ingen adress som väntar på godkännande",
        "NO_PENDING_SLUG",
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att uppdatera arbetsytans adress",
    );
  }
}

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    await requireSuperAdminUser();
    const { tenantId } = await params;
    await requireTenant(tenantId);

    await deleteTenantById(tenantId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera arbetsytan");
  }
}
