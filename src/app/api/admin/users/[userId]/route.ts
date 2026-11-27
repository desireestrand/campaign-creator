import { NextResponse, type NextRequest } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { deleteUserAccount } from "@/database/users";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Context = { params: Promise<{ userId: string }> };

export async function DELETE(req: NextRequest, { params }: Context) {
  try {
    const admin = await requireSuperAdminUser();
    const { userId } = await params;

    if (!(await deleteUserAccount(userId, admin.id))) {
      throw notFound("Kontot hittades inte", "USER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera kontot");
  }
}
