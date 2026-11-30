import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { publishingSettingsSchema } from "@/validators/adminValidator";
import {
  getPublishingSettings,
  updatePublishingSettings,
} from "@/database/settings";
import {
  getPublishingSettingsView,
  toStoredPublishingSettings,
} from "@/lib/publishing/config";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const input: z.output<typeof publishingSettingsSchema> =
      await validateJsonBody(req, publishingSettingsSchema);

    const stored = await getPublishingSettings();
    if (
      input.metaAppId &&
      !input.metaAppSecret &&
      !stored.metaAppSecretEncrypted
    ) {
      throw badRequest("Ange Meta-appens app secret");
    }
    if (
      input.threadsAppId &&
      !input.threadsAppSecret &&
      !stored.threadsAppSecretEncrypted
    ) {
      throw badRequest("Ange Threads-appens app secret");
    }

    await updatePublishingSettings(toStoredPublishingSettings(input));
    return NextResponse.json({ settings: await getPublishingSettingsView() });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara publiceringsinställningarna",
    );
  }
}
