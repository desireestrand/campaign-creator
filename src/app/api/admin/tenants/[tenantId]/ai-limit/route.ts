import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { aiTokenLimitSchema } from "@/validators/adminValidator";
import { setTenantAiTokenLimit } from "@/database/aiUsage";
import { tenantExists } from "@/database/tenants";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ tenantId: string }> };

export async function PUT(req: NextRequest, { params }: Context) {
  try {
    await requireSuperAdminUser();
    const { tenantId } = await params;
    const { limit }: z.output<typeof aiTokenLimitSchema> =
      await validateJsonBody(req, aiTokenLimitSchema);
    if (!(await tenantExists(tenantId))) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }

    await setTenantAiTokenLimit(tenantId, limit);
    return NextResponse.json({ limit });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att spara AI-gränsen");
  }
}
