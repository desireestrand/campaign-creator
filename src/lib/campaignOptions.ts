// Shared with client components: only type imports from Prisma here.
import type { Awareness, Platform } from "@prisma/client";

/** Platforms in display order. */
export const PLATFORMS: Platform[] = [
  "INSTAGRAM",
  "FACEBOOK",
  "THREADS",
  "LINKEDIN",
  "TIKTOK",
  "YOUTUBE",
  "GOOGLE_ADS",
  "META_ADS",
  "EMAIL",
  "SMS",
];

export const PLATFORM_LABELS: Record<Platform, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  THREADS: "Threads",
  LINKEDIN: "LinkedIn",
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  GOOGLE_ADS: "Google Ads",
  META_ADS: "Meta Ads",
  EMAIL: "E-post",
  SMS: "SMS",
};

/** Character limits per field; missing = no limit (or no such field). */
export interface CharLimits {
  headline?: number;
  preheader?: number;
  description?: number;
  body?: number;
  cta?: number;
}

export const CHAR_LIMITS: Record<Platform, CharLimits> = {
  // Organic posts: caption only. Instagram's 2,200 includes the hashtags.
  INSTAGRAM: { body: 2200 },
  FACEBOOK: { body: 5000 },
  THREADS: { body: 500 },
  LINKEDIN: { body: 3000 },
  TIKTOK: { body: 2200 },
  YOUTUBE: { body: 1500 },
  // Ads.
  GOOGLE_ADS: { headline: 30, body: 90, cta: 30 },
  META_ADS: { headline: 40, description: 30, body: 125, cta: 20 },
  EMAIL: { headline: 60, preheader: 100, body: 5000, cta: 30 },
  SMS: { body: 160 },
};

/** SMS body limit; the link is appended after a space. */
export function smsBodyLimit(link: string | null | undefined) {
  return (CHAR_LIMITS.SMS.body ?? 160) - (link ? link.length + 1 : 0);
}

export type PostField =
  | "headline"
  | "preheader"
  | "description"
  | "bodyText"
  | "hashtags"
  | "cta"
  | "link";

/** Organic posts: the caption and its hashtags. */
const POST_TEXT: PostField[] = ["bodyText", "hashtags"];

/** Editable fields per platform, in form order. */
export const POST_FIELDS: Record<Platform, PostField[]> = {
  INSTAGRAM: POST_TEXT,
  FACEBOOK: POST_TEXT,
  THREADS: POST_TEXT,
  LINKEDIN: POST_TEXT,
  TIKTOK: POST_TEXT,
  YOUTUBE: POST_TEXT,
  GOOGLE_ADS: ["headline", "bodyText", "cta"],
  // Meta's ad form order: primary text, headline, description, CTA button.
  META_ADS: ["bodyText", "headline", "description", "cta"],
  EMAIL: ["headline", "preheader", "bodyText", "cta"],
  SMS: ["bodyText", "link"],
};

export const CAMPAIGN_PROMPT_MAX = 5000;

export interface AwarenessOption {
  label: string;
  hint: string;
  /** Instruction for the AI prompt. */
  prompt: string;
}

/** Keys match the Prisma `Awareness` enum. */
export const AWARENESS: Record<Awareness, AwarenessOption> = {
  COLD: {
    label: "Kall målgrupp",
    hint: "Känner inte till varumärket",
    prompt:
      "Cold audience that does not know the brand: educate, use curiosity hooks and low-friction asks.",
  },
  WARM: {
    label: "Varm målgrupp",
    hint: "Retargeting, känner redan till er",
    prompt:
      "Warm audience that already knows the brand: give proof, handle objections and add urgency.",
  },
};

// Tuple type so it can feed z.enum().
export const AWARENESS_IDS = Object.keys(AWARENESS) as [Awareness, ...Awareness[]];
