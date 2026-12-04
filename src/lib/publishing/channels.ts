import type {
  AdDeliveryMode,
  Platform,
  PublicationStatus,
  Variant,
} from "@prisma/client";

export const PROVIDERS = ["meta", "threads"] as const;
export type Provider = (typeof PROVIDERS)[number];

/** Platforms published as organic posts through a connected SocialAccount. */
export type OrganicPlatform = "INSTAGRAM" | "FACEBOOK" | "THREADS";
export type PublishPlatform = OrganicPlatform | "META_ADS";

export const ORGANIC_PLATFORMS: OrganicPlatform[] = [
  "INSTAGRAM",
  "FACEBOOK",
  "THREADS",
];

export const PUBLISH_PLATFORMS: PublishPlatform[] = [
  ...ORGANIC_PLATFORMS,
  "META_ADS",
];

export const PLATFORM_PROVIDER: Record<PublishPlatform, Provider> = {
  INSTAGRAM: "meta",
  FACEBOOK: "meta",
  THREADS: "threads",
  META_ADS: "meta",
};

export const PROVIDER_LABELS: Record<Provider, string> = {
  meta: "Meta",
  threads: "Threads",
};

export function isPublishPlatform(p: Platform): p is PublishPlatform {
  return (PUBLISH_PLATFORMS as Platform[]).includes(p);
}

export function isOrganicPlatform(p: Platform): p is OrganicPlatform {
  return (ORGANIC_PLATFORMS as Platform[]).includes(p);
}

export function isProvider(value: string): value is Provider {
  return (PROVIDERS as readonly string[]).includes(value);
}

export function callbackPath(provider: Provider) {
  return `/api/connections/${provider}/callback`;
}

export interface SocialAccountView {
  platform: PublishPlatform;
  name: string;
  demo: boolean;
  tokenExpiresAt: string | null;
  /** META_ADS only: the ad account currency (ISO code). */
  currency: string | null;
}

export interface MetaPageView {
  pageId: string;
  name: string;
  instagramUsername: string | null;
  selected: boolean;
}

export interface MetaAdAccountView {
  adAccountId: string;
  name: string;
  active: boolean;
  demo: boolean;
  selected: boolean;
}

export interface PublicationView {
  id: string;
  platform: PublishPlatform;
  status: PublicationStatus;
  /** META_ADS: Meta's effective_status, e.g. CAMPAIGN_PAUSED (see adStatusInfo). */
  effectiveStatus: string | null;
  /** META_ADS (live): the A/B test's Meta campaign status, ACTIVE or PAUSED. */
  metaCampaignStatus: string | null;
  demo: boolean;
  accountName: string;
  permalink: string | null;
  error: string | null;
  textVariant: Variant | null;
  imageVariant: Variant | null;
  deliveryMode: AdDeliveryMode | null;
  pausedAt: string | null;
  createdAt: string;
}

export function publishText(post: {
  bodyText: string;
  hashtags?: string | null;
}) {
  return [post.bodyText.trim(), post.hashtags?.trim()]
    .filter(Boolean)
    .join("\n\n");
}
