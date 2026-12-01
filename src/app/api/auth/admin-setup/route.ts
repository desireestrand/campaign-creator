import { NextResponse, type NextRequest } from "next/server";
import { validateJsonBody } from "@/validators/validate";
import { adminSetupSchema } from "@/validators/authValidator";
import {
  cancelAdminVerification,
  issueAdminVerification,
} from "@/database/adminVerification";
import { sendAdminVerificationEmail } from "@/lib/email";
import { rootUrl } from "@/lib/domain";
import { normalizeEmail } from "@/utils/email";
import { AppError } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

const accepted = (extra: Record<string, unknown> = {}) =>
  NextResponse.json({ verificationRequired: true, ...extra }, { status: 202 });

export async function POST(req: NextRequest) {
  try {
    const { email } = await validateJsonBody(req, adminSetupSchema);

    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail || email !== normalizeEmail(adminEmail)) {
      return accepted();
    }

    const token = await issueAdminVerification({ email });
    if (!token) return accepted();

    const verificationUrl = rootUrl(
      `/auth/verify-admin?token=${encodeURIComponent(token)}`,
    );

    if (process.env.NODE_ENV === "development" || !process.env.RESEND_API_KEY) {
      return accepted({ mockVerificationUrl: verificationUrl });
    }

    if (!process.env.NEXT_PUBLIC_ROOT_DOMAIN) {
      await cancelAdminVerification(token);
      throw new AppError(
        503,
        "MISCONFIGURED_DOMAIN",
        "Rotdomänen är inte konfigurerad",
      );
    }

    try {
      await sendAdminVerificationEmail(email, verificationUrl);
    } catch (emailError) {
      await cancelAdminVerification(token);
      console.error("Admin verification email failed:", emailError);
      throw new AppError(
        503,
        "EMAIL_FAILED",
        "Det gick inte att skicka verifieringsmejlet",
      );
    }

    return accepted();
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att starta admin-registreringen",
    );
  }
}
