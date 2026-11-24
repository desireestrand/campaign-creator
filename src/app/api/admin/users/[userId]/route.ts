import { NextResponse } from "next/server";
import { requireSuperAdminUser } from "@/middleware/auth";
import { deleteUserAccount } from "@/database/users";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function DELETE(req, { params }) {
  try {
    await requireSuperAdminUser();
    const { userId } = await params;

    if (!(await deleteUserAccount(userId))) {
      throw notFound("Kontot hittades inte", "USER_NOT_FOUND");
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera kontot");
  }
}
