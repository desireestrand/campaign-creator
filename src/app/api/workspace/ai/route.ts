import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { aiSettingsSchema } from "@/validators/aiValidator";
import {
  getTenantAiSettings,
  updateTenantAiSettings,
} from "@/database/tenants";
import { toAiSettingsView, toStoredAiSettings } from "@/lib/ai/settingsInput";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan ändra AI-inställningarna");
    }
    const input: z.output<typeof aiSettingsSchema> = await validateJsonBody(
      req,
      aiSettingsSchema,
    );

    await updateTenantAiSettings(tenantId, toStoredAiSettings(input));
    const stored = await getTenantAiSettings(tenantId);
    if (!stored)
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    return NextResponse.json({ settings: toAiSettingsView(stored) });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara AI-inställningarna",
    );
  }
}
