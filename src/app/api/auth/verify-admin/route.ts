import { NextResponse, type NextRequest } from "next/server";
import { validateJsonBody } from "@/validators/validate";
import { verifyAdminSchema } from "@/validators/authValidator";
import { completeAdminVerification } from "@/database/adminVerification";
import { sessionCookie } from "@/lib/sessionCookie";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await validateJsonBody(req, verifyAdminSchema);

    const user = await completeAdminVerification(token, password);
    if (!user) {
      throw badRequest(
        "Verifieringslänken är ogiltig eller har gått ut",
        "INVALID_TOKEN",
      );
    }

    const res = NextResponse.json({ verified: true, url: "/admin" });
    res.headers.append("Set-Cookie", await sessionCookie(user));
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att verifiera admin-e-posten",
    );
  }
}
