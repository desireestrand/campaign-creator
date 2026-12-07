import "server-only";
import { AppError } from "@/utils/error";
import { GRAPH_VERSION, type AppCredentials } from "./config";

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

const META_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "read_insights",
  "instagram_basic",
  "instagram_content_publish",
  "ads_management",
  "ads_read",
];

const AD_ACCOUNT_ACTIVE = 1;

type Params = Record<string, string>;

interface GraphError {
  error?: {
    message?: string;
    error_user_title?: string;
    error_user_msg?: string;
    code?: number;
    error_subcode?: number;
  };
}

export async function graphRequest<T>(
  url: string,
  { method = "GET", params }: { method?: "GET" | "POST"; params: Params },
): Promise<T> {
  const body = new URLSearchParams(params);
  const res = await fetch(method === "GET" ? `${url}?${body}` : url, {
    method,
    body: method === "POST" ? body : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const data = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok || data.error) {
    const err = data.error;
    const detail = [
      err?.error_user_title,
      err?.error_user_msg || err?.message || res.statusText,
      err?.code && `(code ${err.code}${err.error_subcode ? `, subcode ${err.error_subcode}` : ""})`,
    ]
      .filter(Boolean)
      .join(" – ");
    throw new MetaApiError(`Meta svarade: ${detail}`, err?.code, err?.error_subcode);
  }
  return data;
}

export class MetaApiError extends AppError {
  readonly metaCode: number | undefined;
  readonly metaSubcode: number | undefined;

  constructor(message: string, metaCode?: number, metaSubcode?: number) {
    super(502, "META_API_ERROR", message);
    this.name = "MetaApiError";
    this.metaCode = metaCode;
    this.metaSubcode = metaSubcode;
  }
}

/** Meta's "object does not exist" error: the post or ad was deleted on Meta's side. */
export function isMetaObjectMissing(error: unknown) {
  return (
    error instanceof MetaApiError && error.metaCode === 100 && error.metaSubcode === 33
  );
}

export function metaAuthorizeUrl(app: AppCredentials, state: string) {
  const params = new URLSearchParams({
    client_id: app.appId,
    redirect_uri: app.redirectUri,
    state,
    response_type: "code",
    scope: META_SCOPES.join(","),
  });
  return `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth?${params}`;
}

interface MetaPage {
  id: string;
  name: string;
  accessToken: string;
  instagram: { id: string; username: string } | null;
}

interface MetaAdAccount {
  id: string;
  name: string;
  currency: string;
  active: boolean;
}

export interface MetaConnection {
  pages: MetaPage[];
  adAccounts: MetaAdAccount[];
  userAccessToken: string;
  userTokenExpiresAt: Date | null;
}

async function fetchAdAccounts(accessToken: string): Promise<MetaAdAccount[]> {
  const res = await graphRequest<{
    data: { id: string; name?: string; currency: string; account_status: number }[];
  }>(`${GRAPH}/me/adaccounts`, {
    params: {
      fields: "id,name,currency,account_status",
      limit: "100",
      access_token: accessToken,
    },
  });
  return res.data.map((a) => ({
    id: a.id,
    name: a.name || a.id,
    currency: a.currency,
    active: a.account_status === AD_ACCOUNT_ACTIVE,
  }));
}

export interface SandboxAdAccount extends MetaAdAccount {
  accessToken: string;
}

export async function fetchSandboxAdAccount(): Promise<SandboxAdAccount | null> {
  const rawId = process.env.META_SANDBOX_AD_ACCOUNT_ID?.trim();
  const accessToken = process.env.META_SANDBOX_ACCESS_TOKEN?.trim();
  if (!rawId || !accessToken) return null;
  const id = rawId.startsWith("act_") ? rawId : `act_${rawId}`;
  const a = await graphRequest<{ name?: string; currency: string; account_status: number }>(
    `${GRAPH}/${id}`,
    { params: { fields: "name,currency,account_status", access_token: accessToken } },
  );
  return {
    id,
    name: `${a.name || "Sandbox"} (sandbox)`,
    currency: a.currency,
    active: a.account_status === AD_ACCOUNT_ACTIVE,
    accessToken,
  };
}

export async function exchangeMetaCode(
  app: AppCredentials,
  code: string,
): Promise<MetaConnection> {
  const short = await graphRequest<{ access_token: string }>(
    `${GRAPH}/oauth/access_token`,
    {
      params: {
        client_id: app.appId,
        client_secret: app.appSecret,
        redirect_uri: app.redirectUri,
        code,
      },
    },
  );
  const long = await graphRequest<{ access_token: string; expires_in?: number }>(
    `${GRAPH}/oauth/access_token`,
    {
      params: {
        grant_type: "fb_exchange_token",
        client_id: app.appId,
        client_secret: app.appSecret,
        fb_exchange_token: short.access_token,
      },
    },
  );
  const pages = await graphRequest<{
    data: {
      id: string;
      name: string;
      access_token: string;
      instagram_business_account?: { id: string; username?: string };
    }[];
  }>(`${GRAPH}/me/accounts`, {
    params: {
      fields: "id,name,access_token,instagram_business_account{id,username}",
      access_token: long.access_token,
    },
  });
  const adAccounts = await fetchAdAccounts(long.access_token).catch(() => []);
  return {
    pages: pages.data.map((p) => ({
      id: p.id,
      name: p.name,
      accessToken: p.access_token,
      instagram: p.instagram_business_account
        ? {
            id: p.instagram_business_account.id,
            username: p.instagram_business_account.username ?? p.name,
          }
        : null,
    })),
    adAccounts,
    userAccessToken: long.access_token,
    userTokenExpiresAt: long.expires_in
      ? new Date(Date.now() + long.expires_in * 1000)
      : null,
  };
}

export interface PublishResult {
  externalId: string;
  permalink: string | null;
}

export async function publishFacebookPost(args: {
  pageId: string;
  accessToken: string;
  imageUrl: string | null;
  text: string;
}): Promise<PublishResult> {
  const created = await graphRequest<{ id: string; post_id?: string }>(
    `${GRAPH}/${args.pageId}/${args.imageUrl ? "photos" : "feed"}`,
    {
      method: "POST",
      params: {
        ...(args.imageUrl && { url: args.imageUrl }),
        message: args.text,
        access_token: args.accessToken,
      },
    },
  );
  const postId = created.post_id ?? created.id;
  const post = await graphRequest<{ permalink_url?: string }>(
    `${GRAPH}/${postId}`,
    { params: { fields: "permalink_url", access_token: args.accessToken } },
  ).catch(() => null);
  return { externalId: postId, permalink: post?.permalink_url ?? null };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function publishInstagramImage(args: {
  igUserId: string;
  accessToken: string;
  imageUrl: string;
  caption: string;
}): Promise<PublishResult> {
  const { igUserId, accessToken } = args;
  const container = await graphRequest<{ id: string }>(
    `${GRAPH}/${igUserId}/media`,
    {
      method: "POST",
      params: {
        image_url: args.imageUrl,
        caption: args.caption,
        access_token: accessToken,
      },
    },
  );

  for (let attempt = 0; attempt < 10; attempt++) {
    const { status_code } = await graphRequest<{ status_code?: string }>(
      `${GRAPH}/${container.id}`,
      { params: { fields: "status_code", access_token: accessToken } },
    );
    if (status_code === "FINISHED") break;
    if (status_code === "ERROR" || status_code === "EXPIRED") {
      throw new AppError(
        502,
        "META_API_ERROR",
        "Instagram kunde inte behandla bilden",
      );
    }
    await sleep(1500);
  }

  const media = await graphRequest<{ id: string }>(
    `${GRAPH}/${igUserId}/media_publish`,
    {
      method: "POST",
      params: { creation_id: container.id, access_token: accessToken },
    },
  );
  const info = await graphRequest<{ permalink?: string }>(
    `${GRAPH}/${media.id}`,
    { params: { fields: "permalink", access_token: accessToken } },
  ).catch(() => null);
  return { externalId: media.id, permalink: info?.permalink ?? null };
}
