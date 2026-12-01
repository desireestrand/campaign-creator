import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { validateJsonBody } from "@/validators/validate";
import { registerSchema } from "@/validators/authValidator";
import { createTenantWithOwner, isEmailRegistered } from "@/database/tenants";
import { autoPopulateBrandProfile } from "@/lib/ai/autoPopulateBrandProfile";
import { normalizeEmail } from "@/utils/email";
import { badRequest } from "@/utils/error";
import { enforceRateLimit } from "@/lib/rateLimit";
import { handleRouteError } from "@/utils/handleRouteError";

// Scrapes the website and builds the brand profile with AI. Vercel's default limit can cut it off. 300 s is the Hobby
// max with Fluid Compute; without it the max is 60, so lower this then.
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, "register");
    const {
      orgName,
      subdomain,
      website,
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
      website,
      email,
      password,
    });

    await autoPopulateBrandProfile({
      tenantId: tenant.id,
      brandName: orgName,
      website,
    });

    return NextResponse.json({ slug: tenant.slug }, { status: 201 });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att skapa kontot");
  }
}
