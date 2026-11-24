import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { postUpdateSchema } from "@/validators/campaignValidator";
import { updatePostById } from "@/database/campaigns";
import { saveTenantImage } from "@/lib/storage";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ postId: string }> };

export async function PATCH(req: NextRequest, { params }: Context) {
  try {
    const { tenantId } = await requireTenantUser();
    const { postId } = await params;
    const { exportedImageDataUrl, editorState, ...fields } =
      await validateJsonBody(req, postUpdateSchema);

    let editedImageUrl: string | undefined;
    if (
      typeof exportedImageDataUrl === "string" &&
      exportedImageDataUrl.startsWith("data:image/png;base64,")
    ) {
      const base64Data = exportedImageDataUrl.replace(
        /^data:image\/png;base64,/,
        "",
      );
      const buffer = Buffer.from(base64Data, "base64");
      editedImageUrl = await saveTenantImage(tenantId, buffer, "png");
    }

    const post = await updatePostById(tenantId, postId, {
      ...fields,
      ...(editorState !== undefined && {
        editorState:
          editorState === null
            ? Prisma.JsonNull
            : (editorState as Prisma.InputJsonValue),
      }),
      ...(editedImageUrl !== undefined ? { editedImageUrl } : {}),
    });
    if (!post) throw notFound("Inlägget hittades inte");

    return NextResponse.json({ post });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att spara inlägget");
  }
}