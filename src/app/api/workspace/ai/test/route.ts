import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { aiTestSchema } from "@/validators/aiValidator";
import { resolveWorkspaceTestConfig } from "@/lib/ai/config";
import { testAiConfig } from "@/lib/ai/provider";
import { forbidden } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan testa AI-nyckeln");
    }
    const { apiKey, model }: z.output<typeof aiTestSchema> =
      await validateJsonBody(req, aiTestSchema);

    const config = await resolveWorkspaceTestConfig(tenantId, {
      apiKey,
      model,
    });
    return NextResponse.json(await testAiConfig(config));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att testa nyckeln");
  }
}
