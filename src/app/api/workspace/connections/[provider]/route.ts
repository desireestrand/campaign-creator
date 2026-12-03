import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import {
  getMetaAdAccountViews,
  getMetaPageViews,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { isProvider, type Provider } from "@/lib/publishing/channels";
import {
  disconnectProvider,
  selectMetaAdAccount,
  selectMetaPage,
  startConnection,
} from "@/lib/publishing/connect";
import { badRequest, forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Params = { params: Promise<{ provider: string }> };

const selectSchema = z.union([
  z.object({ pageId: z.string().min(1).max(100) }),
  z.object({ adAccountId: z.string().min(1).max(100) }),
]);

async function authorize({ params }: Params) {
  const { provider } = await params;
  if (!isProvider(provider)) throw notFound("Okänd tjänst");
  const { user, tenantId, slug } = await requireTenantUser();
  if (!canManageMembers(user, tenantId)) {
    throw forbidden("Endast ägaren kan ansluta konton");
  }
  return { provider: provider as Provider, user, tenantId, slug };
}

async function connections(tenantId: string) {
  const [accounts, metaPages, metaAdAccounts] = await Promise.all([
    getSocialAccountViews(tenantId),
    getMetaPageViews(tenantId),
    getMetaAdAccountViews(tenantId),
  ]);
  return { accounts, metaPages, metaAdAccounts };
}

export async function POST(req: NextRequest, ctx: Params) {
  try {
    const { provider, user, tenantId, slug } = await authorize(ctx);
    const { redirectUrl } = await startConnection(provider, {
      tenantId,
      slug,
      userId: user.id,
    });
    return NextResponse.json({ redirectUrl, ...(await connections(tenantId)) });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ansluta kontot");
  }
}

export async function PATCH(req: NextRequest, ctx: Params) {
  try {
    const { provider, tenantId } = await authorize(ctx);
    if (provider !== "meta") throw badRequest("Endast Meta har flera konton");
    const body = await validateJsonBody(req, selectSchema);
    if ("pageId" in body) await selectMetaPage(tenantId, body.pageId);
    else await selectMetaAdAccount(tenantId, body.adAccountId);
    return NextResponse.json(await connections(tenantId));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att byta konto");
  }
}

export async function DELETE(req: NextRequest, ctx: Params) {
  try {
    const { provider, tenantId } = await authorize(ctx);
    await disconnectProvider(tenantId, provider);
    return NextResponse.json(await connections(tenantId));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att koppla från kontot");
  }
}
