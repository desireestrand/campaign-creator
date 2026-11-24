import { NextResponse } from "next/server";
import { validateJsonBody } from "@/validators/validate";
import { verifyAdminSchema } from "@/validators/authValidator";
import { completeAdminVerification } from "@/database/adminVerification";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req) {
  try {
    const { token, password } = await validateJsonBody(req, verifyAdminSchema);

    const verified = await completeAdminVerification(token, password);
    if (!verified) {
      throw badRequest(
        "Verifieringslänken är ogiltig eller har gått ut",
        "INVALID_TOKEN",
      );
    }

    return NextResponse.json({ verified: true });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att verifiera admin-e-posten",
    );
  }
}
