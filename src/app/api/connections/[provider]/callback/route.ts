import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, getCurrentUser } from "@/middleware/auth";
import { isProvider } from "@/lib/publishing/channels";
import { completeConnection } from "@/lib/publishing/connect";
import { readOAuthState } from "@/lib/publishing/oauthState";
import { rootUrl, tenantUrl } from "@/lib/domain";
import { AppError } from "@/utils/error";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  const { provider } = await params;
  const query = req.nextUrl.searchParams;
  const state = isProvider(provider)
    ? readOAuthState(query.get("state"), provider)
    : null;
  if (!state) return NextResponse.redirect(rootUrl("/workspaces"));

  const back = (result: Record<string, string>) =>
    NextResponse.redirect(
      tenantUrl(state.slug, `/settings?${new URLSearchParams(result)}`),
    );

  const user = await getCurrentUser();
  if (
    !user ||
    user.id !== state.userId ||
    !canManageMembers(user, state.tenantId)
  ) {
    return back({ connectError: "Du har inte behörighet att ansluta konton" });
  }

  const code = query.get("code");
  if (!code) {
    return back({
      connectError:
        query.get("error_description") || "Anslutningen avbröts",
    });
  }

  try {
    await completeConnection(state, code);
    return back({ connected: provider });
  } catch (error) {
    console.error(`[connections] ${provider} callback failed:`, error);
    return back({
      connectError:
        error instanceof AppError
          ? error.message
          : "Det gick inte att ansluta kontot",
    });
  }
}
