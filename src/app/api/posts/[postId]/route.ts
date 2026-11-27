import { NextResponse, type NextRequest } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { postSaveSchema } from "@/validators/campaignValidator";
import { saveChannelByPostId } from "@/database/campaigns";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ postId: string }> };

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const { tenantId } = await requireTenantUser();
    const { postId } = await params;
    const data = await validateJsonBody(req, postSaveSchema);

    const post = await saveChannelByPostId(tenantId, postId, data);
    if (!post) throw notFound("Inlägget hittades inte");

    return NextResponse.json({ post });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att spara inlägget");
  }
}
