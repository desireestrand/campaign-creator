import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { aiSettingsSchema } from "@/validators/aiValidator";
import {
  getPlatformAiSettings,
  updatePlatformAiSettings,
} from "@/database/settings";
import { toAiSettingsView, toStoredAiSettings } from "@/lib/ai/settingsInput";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const input: z.output<typeof aiSettingsSchema> = await validateJsonBody(
      req,
      aiSettingsSchema,
    );

    await updatePlatformAiSettings(toStoredAiSettings(input));
    const settings = toAiSettingsView(await getPlatformAiSettings());
    return NextResponse.json({ settings });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara AI-inställningarna",
    );
  }
}
