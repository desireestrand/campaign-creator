import "server-only";
import {
  getMetaAdAccount,
  getMetaPage,
  getTenantIdentity,
  replaceMetaAdAccounts,
  replaceMetaPages,
  replaceSocialAccounts,
  setSelectedMetaAdAccount,
  setSelectedMetaPage,
  type NewMetaPage,
} from "@/database/socialAccounts";
import { encryptSecret } from "@/lib/ai/secrets";
import { handleFor } from "@/lib/brandProfile";
import { badRequest, notFound } from "@/utils/error";
import type { Provider } from "./channels";
import { resolveAppCredentials } from "./config";
import { exchangeMetaCode, metaAuthorizeUrl } from "./meta";
import { pauseRunningAdCampaigns } from "./metaAds";
import { createOAuthState, type OAuthState } from "./oauthState";
import { exchangeThreadsCode, threadsAuthorizeUrl } from "./threads";

async function saveMetaPages(tenantId: string, pages: NewMetaPage[]) {
  if (!pages.length) {
    throw badRequest(
      "Hittade ingen Facebook-sida. Välj minst en sida när du ansluter.",
    );
  }
  await replaceMetaPages(tenantId, pages);
}

export async function selectMetaPage(tenantId: string, pageId: string) {
  const page = await getMetaPage(tenantId, pageId);
  if (!page) throw notFound("Sidan hittades inte. Anslut Meta igen.");
  await setSelectedMetaPage(tenantId, pageId);
}

export async function selectMetaAdAccount(tenantId: string, adAccountId: string) {
  const account = await getMetaAdAccount(tenantId, adAccountId);
  if (!account) throw notFound("Annonskontot hittades inte. Anslut Meta igen.");
  if (!account.active) throw badRequest("Annonskontot är inte aktivt hos Meta.");
  await setSelectedMetaAdAccount(tenantId, adAccountId);
}

export async function disconnectProvider(tenantId: string, provider: Provider) {
  if (provider === "threads") {
    await replaceSocialAccounts(tenantId, ["THREADS"], []);
  } else {
    // Without the token Flöda can't pause ads anymore, so stop them first.
    await pauseRunningAdCampaigns(tenantId);
    await replaceMetaPages(tenantId, []);
    await replaceMetaAdAccounts(tenantId, []);
  }
}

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

  // DEMO: no Meta/Threads app configured, so fake a connection with placeholder
  // accounts (demo: true, no token) instead of running OAuth. Everything below is demo-only.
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
  await replaceMetaAdAccounts(ctx.tenantId, [
    {
      demo: true,
      adAccountId: `act_demo_${tenant.slug}`,
      name: tenant.name,
      currency: "SEK",
      active: true,
      accessTokenEncrypted: null,
      tokenExpiresAt: null,
    },
  ]);
  return { redirectUrl: null };
}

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

  const meta = await exchangeMetaCode(app, code);
  await saveMetaPages(
    state.tenantId,
    meta.pages.map((p) => ({
      demo: false,
      pageId: p.id,
      name: p.name,
      instagramId: p.instagram?.id ?? null,
      instagramUsername: p.instagram?.username ?? null,
      accessTokenEncrypted: encryptSecret(p.accessToken),
    })),
  );
  if (!meta.adAccounts) return;
  const userToken = encryptSecret(meta.userAccessToken);
  await replaceMetaAdAccounts(
    state.tenantId,
    meta.adAccounts.map((a) => ({
      demo: false,
      adAccountId: a.id,
      name: a.name,
      currency: a.currency,
      active: a.active,
      accessTokenEncrypted: userToken,
      tokenExpiresAt: meta.userTokenExpiresAt,
    })),
  );
}
