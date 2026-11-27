import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { validateJsonBody } from "@/validators/validate";
import { registerSchema } from "@/validators/authValidator";
import { createTenantWithOwner, isEmailRegistered } from "@/database/tenants";
import { normalizeEmail } from "@/utils/email";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    const {
      orgName,
      subdomain,
      email,
      password,
    }: z.output<typeof registerSchema> = await validateJsonBody(
      req,
      registerSchema,
    );

    const adminEmail = process.env.ADMIN_EMAIL;
    const isAdminEmail = !!adminEmail && email === normalizeEmail(adminEmail);

    if (isAdminEmail || (await isEmailRegistered(email))) {
      throw badRequest("E-postadressen är redan registrerad", "EMAIL_EXISTS");
    }

    const tenant = await createTenantWithOwner({
      orgName,
      subdomain,
      email,
      password,
    });
    return NextResponse.json({ slug: tenant.slug }, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skapa kontot");
  }
}
