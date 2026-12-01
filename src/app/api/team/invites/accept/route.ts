import { NextResponse, type NextRequest } from "next/server";
import { validateJsonBody } from "@/validators/validate";
import { acceptInviteSchema } from "@/validators/teamValidator";
import { acceptInvite } from "@/database/invites";
import { sessionCookie } from "@/lib/sessionCookie";
import { rootUrl, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { badRequest } from "@/utils/error";
import { enforceRateLimit } from "@/lib/rateLimit";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, "acceptInvite");
    const { token, password } = await validateJsonBody(req, acceptInviteSchema);

    const user = await acceptInvite(token, password);
    if (!user) {
      throw badRequest(
        "Inbjudningslänken är ogiltig eller har gått ut",
        "INVALID_INVITE",
      );
    }

    const slug = user.memberships[0]?.tenant.slug;
    const url = slug ? tenantUrl(slug, CAMPAIGNS_PATH) : rootUrl("/workspaces");
    const res = NextResponse.json({ url });
    res.headers.append("Set-Cookie", await sessionCookie(user));
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att acceptera inbjudan");
  }
}
