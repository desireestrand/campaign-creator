import { NextResponse } from "next/server";
import { validateJsonBody } from "@/validators/validate";
import { acceptInviteSchema } from "@/validators/teamValidator";
import { acceptInvite, getOpenInvite } from "@/database/invites";
import { createAuthSession } from "@/database/authSessions";
import { createLoginHandoff } from "@/database/loginHandoff";
import { revokePreviousSession } from "@/lib/auth";
import { rootUrl } from "@/lib/domain";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req) {
  try {
    const { token, password } = await validateJsonBody(req, acceptInviteSchema);

    const invite = await getOpenInvite(token);
    if (!invite) {
      throw badRequest(
        "Inbjudningslänken är ogiltig eller har gått ut",
        "INVALID_INVITE",
      );
    }

    const userId = await acceptInvite(invite, password);
    if (!userId) {
      throw badRequest(
        "Inbjudningslänken är ogiltig eller har gått ut",
        "INVALID_INVITE",
      );
    }

    await revokePreviousSession(req.headers.get("cookie"));
    const sessionId = await createAuthSession(userId);
    const handoffToken = await createLoginHandoff(userId, sessionId);
    const query = new URLSearchParams({
      token: handoffToken,
      workspace: invite.tenant.slug,
    });
    return NextResponse.json({ url: rootUrl(`/auth/welcome?${query}`) });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att acceptera inbjudan");
  }
}
