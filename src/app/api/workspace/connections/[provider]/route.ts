import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import {
  getMetaPageViews,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { isProvider, type Provider } from "@/lib/publishing/channels";
import {
  disconnectProvider,
  selectMetaPage,
  startConnection,
} from "@/lib/publishing/connect";
import { badRequest, forbidden, notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type Params = { params: Promise<{ provider: string }> };

const selectPageSchema = z.object({ pageId: z.string().min(1).max(100) });

async function authorize({ params }: Params) {
  const { provider } = await params;
  if (!isProvider(provider)) throw notFound("Okänd tjänst");
  const { user, tenantId } = await requireTenantUser();
  if (!canManageMembers(user, tenantId)) {
    throw forbidden("Endast ägaren kan ansluta konton");
  }
  const slug = user.memberships.find((m) => m.tenantId === tenantId)?.slug;
  return { provider: provider as Provider, user, tenantId, slug };
}

/** The connection state the settings card renders. */
async function connections(tenantId: string) {
  const [accounts, metaPages] = await Promise.all([
    getSocialAccountViews(tenantId),
    getMetaPageViews(tenantId),
  ]);
  return { accounts, metaPages };
}

/** Starts connecting: returns Meta's login URL, or connects demo accounts. */
export async function POST(req: NextRequest, ctx: Params) {
  try {
    const { provider, user, tenantId, slug } = await authorize(ctx);
    const { redirectUrl } = await startConnection(provider, {
      tenantId,
      slug: slug ?? "",
      userId: user.id,
    });
    return NextResponse.json({ redirectUrl, ...(await connections(tenantId)) });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ansluta kontot");
  }
}

/** Meta only: picks which connected Facebook Page to publish to. */
export async function PATCH(req: NextRequest, ctx: Params) {
  try {
    const { provider, tenantId } = await authorize(ctx);
    if (provider !== "meta") throw badRequest("Endast Meta har flera sidor");
    const { pageId } = await validateJsonBody(req, selectPageSchema);
    await selectMetaPage(tenantId, pageId);
    return NextResponse.json(await connections(tenantId));
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att byta sida");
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
