import { NextResponse } from "next/server";
import { canAccessWorkspace, requireAuth } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { loginHandoffSchema } from "@/validators/authValidator";
import { createLoginHandoff } from "@/database/loginHandoff";
import { getTenantIdBySlug } from "@/database/tenants";
import { forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req) {
  try {
    const user = await requireAuth();
    const { slug } = await validateJsonBody(req, loginHandoffSchema);

    if (!canAccessWorkspace(user, slug)) {
      throw forbidden("Du är inte medlem i den här arbetsytan");
    }
    if (!(await getTenantIdBySlug(slug))) {
      throw notFound("Arbetsytan hittades inte", "WORKSPACE_NOT_FOUND");
    }

    const token = await createLoginHandoff(user.id, user.sid);
    return NextResponse.json({ slug, token });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att öppna arbetsytan");
  }
}
