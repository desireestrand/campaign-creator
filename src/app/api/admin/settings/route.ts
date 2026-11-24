import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { promptKeywordsSchema } from "@/validators/adminValidator";
import { updatePromptKeywords } from "@/database/settings";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const { promptKeywords }: z.output<typeof promptKeywordsSchema> =
      await validateJsonBody(req, promptKeywordsSchema);

    const settings = await updatePromptKeywords(promptKeywords);
    return NextResponse.json({ settings });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att spara inställningarna",
    );
  }
}
