import "server-only";
import { AppError } from "@/utils/error";
import type { AppCredentials } from "./config";
import { graphRequest, type PublishResult } from "./meta";

/**
 * Threads API: its own login and tokens, separate from Facebook Login.
 * https://developers.facebook.com/docs/threads/get-started
 * https://developers.facebook.com/docs/threads/posts
 */

const THREADS = "https://graph.threads.net";
const API = `${THREADS}/v1.0`;

export const THREADS_SCOPES = ["threads_basic", "threads_content_publish"];

/** Long-lived tokens last 60 days and can be refreshed once they're a day old. */
const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;
const LIFETIME_MS = 60 * 24 * 60 * 60 * 1000;

export function threadsAuthorizeUrl(app: AppCredentials, state: string) {
  const params = new URLSearchParams({
    client_id: app.appId,
    redirect_uri: app.redirectUri,
    state,
    response_type: "code",
    scope: THREADS_SCOPES.join(","),
  });
  return `https://threads.net/oauth/authorize?${params}`;
}

export interface ThreadsAccount {
  userId: string;
  username: string;
  accessToken: string;
  expiresAt: Date;
}

const expiry = (expiresIn: number | undefined) =>
  new Date(Date.now() + (expiresIn ? expiresIn * 1000 : LIFETIME_MS));

export async function exchangeThreadsCode(
  app: AppCredentials,
  code: string,
): Promise<ThreadsAccount> {
  const short = await graphRequest<{ access_token: string; user_id: string }>(
    `${THREADS}/oauth/access_token`,
    {
      method: "POST",
      params: {
        client_id: app.appId,
        client_secret: app.appSecret,
        grant_type: "authorization_code",
        redirect_uri: app.redirectUri,
        code,
      },
    },
  );
  const long = await graphRequest<{ access_token: string; expires_in?: number }>(
    `${THREADS}/access_token`,
    {
      params: {
        grant_type: "th_exchange_token",
        client_secret: app.appSecret,
        access_token: short.access_token,
      },
    },
  );
  const me = await graphRequest<{ id: string; username: string }>(`${API}/me`, {
    params: { fields: "id,username", access_token: long.access_token },
  });
  return {
    userId: me.id,
    username: me.username,
    accessToken: long.access_token,
    expiresAt: expiry(long.expires_in),
  };
}

/** Returns a refreshed token, or null if the current one is still fresh. */
export async function refreshThreadsToken(
  accessToken: string,
  expiresAt: Date | null,
): Promise<{ accessToken: string; expiresAt: Date } | null> {
  if (expiresAt && expiresAt.getTime() < Date.now()) {
    throw new AppError(
      401,
      "SOCIAL_TOKEN_EXPIRED",
      "Threads-kopplingen har gått ut. Anslut kontot igen under Inställningar.",
    );
  }
  const issuedAt = expiresAt ? expiresAt.getTime() - LIFETIME_MS : 0;
  if (Date.now() - issuedAt < REFRESH_AFTER_MS) return null;
  const res = await graphRequest<{ access_token: string; expires_in?: number }>(
    `${THREADS}/refresh_access_token`,
    { params: { grant_type: "th_refresh_token", access_token: accessToken } },
  );
  return { accessToken: res.access_token, expiresAt: expiry(res.expires_in) };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Create a media container, wait until it's ready, then publish. */
export async function publishThreadsPost(args: {
  userId: string;
  accessToken: string;
  imageUrl: string | null;
  text: string;
}): Promise<PublishResult> {
  const { userId, accessToken } = args;
  const container = await graphRequest<{ id: string }>(
    `${API}/${userId}/threads`,
    {
      method: "POST",
      params: {
        text: args.text,
        access_token: accessToken,
        ...(args.imageUrl
          ? { media_type: "IMAGE", image_url: args.imageUrl }
          : { media_type: "TEXT" }),
      },
    },
  );

  for (let attempt = 0; attempt < 10; attempt++) {
    const { status } = await graphRequest<{ status?: string }>(
      `${API}/${container.id}`,
      { params: { fields: "status", access_token: accessToken } },
    );
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED") {
      throw new AppError(
        502,
        "META_API_ERROR",
        "Threads kunde inte behandla inlägget",
      );
    }
    await sleep(1500);
  }

  const post = await graphRequest<{ id: string }>(
    `${API}/${userId}/threads_publish`,
    {
      method: "POST",
      params: { creation_id: container.id, access_token: accessToken },
    },
  );
  const info = await graphRequest<{ permalink?: string }>(`${API}/${post.id}`, {
    params: { fields: "permalink", access_token: accessToken },
  }).catch(() => null);
  return { permalink: info?.permalink ?? null };
}
