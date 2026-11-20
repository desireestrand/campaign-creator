import { workspaceLoginUrl } from "@/lib/domain";
import {
  canEnterWorkspace,
  redirectTo,
  redirectWithSession,
} from "@/lib/sessionCookie";
import { consumeLoginHandoff } from "@/database/loginHandoff";

export async function GET(req, { params }) {
  const { slug } = await params;
  const token = req.nextUrl.searchParams.get("token");
  const handoff = token ? await consumeLoginHandoff(token) : null;

  if (!canEnterWorkspace(handoff?.user, slug)) {
    return redirectTo(workspaceLoginUrl(slug));
  }

  return redirectWithSession("/dashboard", handoff.user, handoff.sessionId);
}
