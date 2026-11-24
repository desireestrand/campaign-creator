import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { aiTestSchema } from "@/validators/aiValidator";
import { resolvePlatformTestConfig } from "@/lib/ai/config";
import { testAiConfig } from "@/lib/ai/provider";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const { apiKey, model }: z.output<typeof aiTestSchema> =
      await validateJsonBody(req, aiTestSchema);

    const config = await resolvePlatformTestConfig({ apiKey, model });
    return NextResponse.json(await testAiConfig(config));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att testa nyckeln");
  }
}
