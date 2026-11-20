import { revokePreviousSession } from "@/lib/auth";
import {
  parseWorkspaceSlug,
  rootUrl,
  tenantUrl,
  workspaceLoginUrl,
} from "@/lib/domain";
import {
  canEnterWorkspace,
  redirectTo,
  redirectWithSession,
} from "@/lib/sessionCookie";
import {
  consumeLoginHandoff,
  createLoginHandoff,
} from "@/database/loginHandoff";

export async function GET(req) {
  const params = req.nextUrl.searchParams;
  const slug = parseWorkspaceSlug(params.get("workspace"));
  const token = params.get("token");
  const handoff = token ? await consumeLoginHandoff(token) : null;

  if (!slug || !canEnterWorkspace(handoff?.user, slug)) {
    return redirectTo(slug ? workspaceLoginUrl(slug) : rootUrl("/auth/login"));
  }

  await revokePreviousSession(req.headers.get("cookie"));

  const workspaceToken = await createLoginHandoff(
    handoff.user.id,
    handoff.sessionId,
  );
  const next = tenantUrl(
    slug,
    `/welcome?${new URLSearchParams({ token: workspaceToken })}`,
  );
  return redirectWithSession(next, handoff.user, handoff.sessionId);
}
