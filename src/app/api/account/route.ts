import { NextResponse, type NextRequest } from "next/server";
import { requireAuth } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { deleteAccountSchema } from "@/validators/authValidator";
import { deleteOwnAccount } from "@/database/users";
import { handleRouteError } from "@/utils/handleRouteError";

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { password } = await validateJsonBody(req, deleteAccountSchema);

    await deleteOwnAccount(user.id, password);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att radera kontot");
  }
}
