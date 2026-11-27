import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { storageSettingsSchema } from "@/validators/adminValidator";
import { updateStorageSettings } from "@/database/settings";
import {
  getStorageSettingsView,
  toStoredStorageSettings,
} from "@/lib/storageSettings";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const input: z.output<typeof storageSettingsSchema> =
      await validateJsonBody(req, storageSettingsSchema);

    await updateStorageSettings(toStoredStorageSettings(input));
    return NextResponse.json({ settings: await getStorageSettingsView() });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara bildlagringen",
    );
  }
}
