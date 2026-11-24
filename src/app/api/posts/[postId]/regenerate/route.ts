import { NextResponse } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { postRewriteSchema } from "@/validators/campaignValidator";
import { getPostForRewrite } from "@/database/campaigns";
import { isRetryableAiError, rewritePost } from "@/lib/gemini";
import { AppError, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req, { params }) {
  try {
    const { tenantId } = await requireTenantUser();
    const { postId } = await params;
    const { mode, instruction, current } = await validateJsonBody(
      req,
      postRewriteSchema,
    );

    const post = await getPostForRewrite(tenantId, postId);
    if (!post) throw notFound("Inlägget hittades inte");

    const { tenant, ...campaign } = post.campaign;
    try {
      const fields = await rewritePost({
        platform: post.platform,
        current: { ...post, ...current },
        mode,
        instruction,
        ctx: { ...campaign, ...tenant },
      });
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
