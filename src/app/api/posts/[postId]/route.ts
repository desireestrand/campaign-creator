import { NextResponse } from "next/server";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { postUpdateSchema } from "@/validators/campaignValidator";
import { updatePostById } from "@/database/campaigns";
import { saveTenantImage } from "@/lib/storage";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function PATCH(req, { params }) {
  try {
    const { tenantId } = await requireTenantUser();
    const { postId } = await params;
    const { exportedImageDataUrl, ...fields } = await validateJsonBody(
      req,
      postUpdateSchema,
    );

    if (
      typeof exportedImageDataUrl === "string" &&
      exportedImageDataUrl.startsWith("data:image/png;base64,")
    ) {
      const base64Data = exportedImageDataUrl.replace(
        /^data:image\/png;base64,/,
        "",
      );
      const buffer = Buffer.from(base64Data, "base64");
      fields.editedImageUrl = await saveTenantImage(tenantId, buffer, "png");
    }

    const post = await updatePostById(tenantId, postId, fields);
    if (!post) throw notFound("Inlägget hittades inte");

    return NextResponse.json({ post });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att spara inlägget");
  }
}
