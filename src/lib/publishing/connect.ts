import "server-only";
import {
  getMetaPage,
  getTenantIdentity,
  replaceMetaPages,
  replaceSocialAccounts,
  type NewMetaPage,
  type NewSocialAccount,
} from "@/database/socialAccounts";
import { encryptSecret } from "@/lib/ai/secrets";
import { handleFor } from "@/lib/brandProfile";
import { badRequest, notFound } from "@/utils/error";
import type { Provider, PublishPlatform } from "./channels";
import { resolveAppCredentials } from "./config";
import { exchangeMetaCode, metaAuthorizeUrl } from "./meta";
import { createOAuthState, type OAuthState } from "./oauthState";
import { exchangeThreadsCode, threadsAuthorizeUrl } from "./threads";

const PROVIDER_PLATFORMS: Record<Provider, PublishPlatform[]> = {
  meta: ["INSTAGRAM", "FACEBOOK"],
  threads: ["THREADS"],
};

export function providerPlatforms(provider: Provider) {
  return PROVIDER_PLATFORMS[provider];
}

/** Publishes to `page` (and its linked Instagram account, if any). */
async function publishToMetaPage(tenantId: string, page: NewMetaPage) {
  const account = (
    platform: PublishPlatform,
    externalId: string,
    name: string,
  ): NewSocialAccount => ({
    platform,
    demo: page.demo,
    externalId,
    name,
    accessTokenEncrypted: page.accessTokenEncrypted,
    tokenExpiresAt: null,
  });
  await replaceSocialAccounts(tenantId, PROVIDER_PLATFORMS.meta, [
    ...(page.instagramId && page.instagramUsername
      ? [account("INSTAGRAM", page.instagramId, `@${page.instagramUsername}`)]
      : []),
    account("FACEBOOK", page.pageId, page.name),
  ]);
}

/** Stores every Page from a Meta login and selects the best one. */
async function saveMetaPages(tenantId: string, pages: NewMetaPage[]) {
  const preferred = pages.find((p) => p.instagramId) ?? pages[0];
  if (!preferred) {
    throw badRequest(
      "Hittade ingen Facebook-sida. Välj minst en sida när du ansluter.",
    );
  }
  await replaceMetaPages(tenantId, pages);
  await publishToMetaPage(tenantId, preferred);
}

/** Switches which of the connected Pages the workspace publishes to. */
export async function selectMetaPage(tenantId: string, pageId: string) {
  const page = await getMetaPage(tenantId, pageId);
  if (!page) throw notFound("Sidan hittades inte. Anslut Meta igen.");
  await publishToMetaPage(tenantId, page);
}

export async function disconnectProvider(tenantId: string, provider: Provider) {
  await replaceSocialAccounts(tenantId, PROVIDER_PLATFORMS[provider], []);
  if (provider === "meta") await replaceMetaPages(tenantId, []);
}

/**
 * Starts connecting a provider. With an app configured this returns Meta's
 * login URL; in demo mode the accounts are created right away, named after
 * the workspace's profile handles.
 */
export async function startConnection(
  provider: Provider,
  ctx: Omit<OAuthState, "provider" | "exp">,
): Promise<{ redirectUrl: string } | { redirectUrl: null }> {
  const app = await resolveAppCredentials(provider);
  if (app) {
    const state = createOAuthState({ ...ctx, provider });
    return {
      redirectUrl:
        provider === "meta"
          ? metaAuthorizeUrl(app, state)
          : threadsAuthorizeUrl(app, state),
    };
  }

  const tenant = await getTenantIdentity(ctx.tenantId);
  if (!tenant) throw notFound("Arbetsytan hittades inte");
  const handle = (key: "instagram" | "threads") =>
    handleFor(tenant, key, tenant.name);

  if (provider === "threads") {
    await replaceSocialAccounts(ctx.tenantId, ["THREADS"], [
      {
        platform: "THREADS",
        demo: true,
        externalId: `demo-threads-${tenant.slug}`,
        name: `@${handle("threads")}`,
        accessTokenEncrypted: null,
        tokenExpiresAt: null,
      },
    ]);
    return { redirectUrl: null };
  }

  // A few Pages, like a real login often returns, so the picker can be tried.
  const demoPage = (
    suffix: string,
    name: string,
    instagram: string | null,
  ): NewMetaPage => ({
    demo: true,
    pageId: `demo-page-${tenant.slug}${suffix}`,
    name,
    instagramId: instagram && `demo-ig-${tenant.slug}${suffix}`,
    instagramUsername: instagram,
    accessTokenEncrypted: null,
  });
  await saveMetaPages(ctx.tenantId, [
    demoPage("", tenant.name, handle("instagram")),
    demoPage("-butik", `${tenant.name} Butik`, `${handle("instagram")}.butik`),
    demoPage("-event", `${tenant.name} Event`, null),
  ]);
  return { redirectUrl: null };
}

/** OAuth callback: exchanges the code and stores the connected accounts. */
export async function completeConnection(state: OAuthState, code: string) {
  const app = await resolveAppCredentials(state.provider);
  if (!app) throw badRequest("Ingen Meta-app är konfigurerad");

  if (state.provider === "threads") {
    const account = await exchangeThreadsCode(app, code);
    await replaceSocialAccounts(state.tenantId, ["THREADS"], [
      {
        platform: "THREADS",
        demo: false,
        externalId: account.userId,
        name: `@${account.username}`,
        accessTokenEncrypted: encryptSecret(account.accessToken),
        tokenExpiresAt: account.expiresAt,
      },
    ]);
    return;
  }

  const pages = await exchangeMetaCode(app, code);
  await saveMetaPages(
    state.tenantId,
    pages.map((p) => ({
      demo: false,
      pageId: p.id,
      name: p.name,
      instagramId: p.instagram?.id ?? null,
      instagramUsername: p.instagram?.username ?? null,
      accessTokenEncrypted: encryptSecret(p.accessToken),
    })),
  );
}
