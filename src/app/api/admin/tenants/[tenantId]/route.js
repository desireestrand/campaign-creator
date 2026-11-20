import { NextResponse } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { deleteTenantById, tenantExists } from "@/database/tenants";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function DELETE(req, { params }) {
  try {
    await requireSuperAdminUser();
    const { tenantId } = await params;

    if (!(await tenantExists(tenantId))) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }

    await deleteTenantById(tenantId);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera arbetsytan");
  }
}
