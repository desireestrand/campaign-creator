// Shared with client components: only type imports from Prisma here.
import type { Platform, PublicationStatus } from "@prisma/client";

/**
 * A provider is one login flow. Meta (Facebook Login for Business) connects a
 * Facebook Page and the Instagram account linked to it; Threads has its own API
 * and login.
 */
export const PROVIDERS = ["meta", "threads"] as const;
export type Provider = (typeof PROVIDERS)[number];

export type PublishPlatform = "INSTAGRAM" | "FACEBOOK" | "THREADS";

/** Platforms that can be published directly, in display order. */
export const PUBLISH_PLATFORMS: PublishPlatform[] = [
  "INSTAGRAM",
  "FACEBOOK",
  "THREADS",
];

export const PLATFORM_PROVIDER: Record<PublishPlatform, Provider> = {
  INSTAGRAM: "meta",
  FACEBOOK: "meta",
  THREADS: "threads",
};

export const PROVIDER_LABELS: Record<Provider, string> = {
  meta: "Meta",
  threads: "Threads",
};

export function isPublishPlatform(p: Platform): p is PublishPlatform {
  return (PUBLISH_PLATFORMS as Platform[]).includes(p);
}

export function isProvider(value: string): value is Provider {
  return (PROVIDERS as readonly string[]).includes(value);
}

/** OAuth redirect path, on the root domain (Meta needs one fixed URL). */
export function callbackPath(provider: Provider) {
  return `/api/connections/${provider}/callback`;
}

export interface SocialAccountView {
  platform: PublishPlatform;
  name: string;
  demo: boolean;
  /** ISO date; null when the token doesn't expire. */
  tokenExpiresAt: string | null;
}

/** A Facebook Page the workspace can choose to publish to. */
export interface MetaPageView {
  pageId: string;
  name: string;
  instagramUsername: string | null;
  selected: boolean;
}

export interface PublicationView {
  id: string;
  platform: PublishPlatform;
  status: PublicationStatus;
  demo: boolean;
  accountName: string;
  permalink: string | null;
  error: string | null;
  createdAt: string;
}

/** The text that gets published: caption followed by the hashtags. */
export function publishText(post: {
  bodyText: string;
  hashtags?: string | null;
}) {
  return [post.bodyText.trim(), post.hashtags?.trim()]
    .filter(Boolean)
    .join("\n\n");
}
