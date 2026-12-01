import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { postRewriteSchema } from "@/validators/campaignValidator";
import { getPostForRewrite } from "@/database/campaigns";
import { getAppSettings } from "@/database/settings";
import { isRetryableAiError, rewritePost } from "@/lib/ai/campaignAi";
import { resolveAiConfig } from "@/lib/ai/config";
import { AppError, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

// AI rewrite. Vercel's default limit can cut it off. 300 s is the Hobby
// max with Fluid Compute; without it the max is 60, so lower this then.
export const maxDuration = 300;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ postId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { postId } = await params;
    const { mode, instruction, current }: z.output<typeof postRewriteSchema> =
      await validateJsonBody(req, postRewriteSchema);

    const [post, { promptKeywords }, aiConfig] = await Promise.all([
      getPostForRewrite(tenantId, postId),
      getAppSettings(),
      resolveAiConfig(tenantId),
    ]);
    if (!post) throw notFound("Inlägget hittades inte");

    const { tenant, ...campaign } = post.campaign;
    try {
      const fields = await rewritePost(
        {
          platform: post.platform,
          current: { ...post, ...current },
          mode,
          instruction,
          ctx: {
            ...campaign,
            ...tenant,
            brandName: tenant.name,
            promptKeywords,
          },
        },
        aiConfig,
      );
      return NextResponse.json({ fields });
    } catch (aiError) {
      if (isRetryableAiError(aiError)) {
        throw new AppError(
          503,
          "AI_OVERLOADED",
          "AI-tjänsten är tillfälligt överbelastad. Försök igen om en stund.",
        );
      }
      throw aiError;
    }
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skriva om inlägget");
  }
}
