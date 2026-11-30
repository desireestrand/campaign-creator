import "server-only";
import { AppError } from "@/utils/error";
import { GRAPH_VERSION, type AppCredentials } from "./config";

/**
 * Facebook Login for Business + Graph API: connects a Facebook Page and the
 * Instagram professional account linked to it, and publishes to both.
 * https://developers.facebook.com/docs/pages-api/posts
 * https://developers.facebook.com/docs/instagram-platform/content-publishing
 */

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;

export const META_SCOPES = [
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_posts",
  "business_management",
  "instagram_basic",
  "instagram_content_publish",
];

type Params = Record<string, string>;

interface GraphError {
  error?: { message?: string; error_user_msg?: string; code?: number };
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
    const message =
      data.error?.error_user_msg || data.error?.message || res.statusText;
    throw new AppError(502, "META_API_ERROR", `Meta svarade: ${message}`);
  }
  return data;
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

export interface MetaPage {
  id: string;
  name: string;
  /** Doesn't expire when derived from a long-lived user token. */
  accessToken: string;
  instagram: { id: string; username: string } | null;
}

/** Code → long-lived user token → the Pages (and linked Instagram) it manages. */
export async function exchangeMetaCode(
  app: AppCredentials,
  code: string,
): Promise<MetaPage[]> {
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
  const long = await graphRequest<{ access_token: string }>(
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
  return pages.data.map((p) => ({
    id: p.id,
    name: p.name,
    accessToken: p.access_token,
    instagram: p.instagram_business_account
      ? {
          id: p.instagram_business_account.id,
          username: p.instagram_business_account.username ?? p.name,
        }
      : null,
  }));
}

export interface PublishResult {
  permalink: string | null;
}

/** A photo post, or a text post when there's no image. */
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
  return { permalink: post?.permalink_url ?? null };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Instagram: create a media container, wait until it's ready, then publish. */
export async function publishInstagramImage(args: {
  igUserId: string;
  accessToken: string;
  /** Must be a public JPEG URL. */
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
  return { permalink: info?.permalink ?? null };
}
