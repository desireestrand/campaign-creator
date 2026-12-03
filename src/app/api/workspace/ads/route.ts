import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import {
  adSettingsSchema,
  type AdSettingsView,
} from "@/validators/adSettingsValidator";
import {
  getTenantAdSettings,
  updateTenantAdSettings,
} from "@/database/tenants";
import { forbidden } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan ändra annonsinställningarna");
    }
    const input: AdSettingsView = await validateJsonBody(req, adSettingsSchema);
    await updateTenantAdSettings(tenantId, input);
    return NextResponse.json({ settings: await getTenantAdSettings(tenantId) });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara annonsinställningarna",
    );
  }
}
