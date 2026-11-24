// Shared with client components: only type imports from Prisma here.
import type { Awareness, Platform } from "@prisma/client";

/** Platforms in display order. */
export const PLATFORMS: Platform[] = [
  "INSTAGRAM",
  "FACEBOOK",
  "X",
  "TIKTOK",
  "LINKEDIN",
  "GOOGLE_ADS",
  "EMAIL",
  "SMS",
];

export const PLATFORM_LABELS: Record<Platform, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  LINKEDIN: "LinkedIn",
  GOOGLE_ADS: "Google Ads",
  TIKTOK: "TikTok",
  X: "X",
  EMAIL: "E-post",
  SMS: "SMS",
};

/** Character limits per field; missing = no limit (or no such field). */
export interface CharLimits {
  headline?: number;
  preheader?: number;
  body?: number;
  cta?: number;
}

export const CHAR_LIMITS: Record<Platform, CharLimits> = {
  INSTAGRAM: { headline: 100, body: 2200, cta: 20 },
  FACEBOOK: { headline: 120, body: 5000, cta: 20 },
  LINKEDIN: { headline: 150, body: 3000, cta: 20 },
  GOOGLE_ADS: { headline: 30, body: 90, cta: 30 },
  TIKTOK: { headline: 100, body: 2200, cta: 20 },
  X: { headline: 60, body: 280, cta: 30 },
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
  | "bodyText"
  | "hashtags"
  | "cta"
  | "link";

const SOCIAL_FIELDS: PostField[] = ["headline", "bodyText", "cta", "hashtags"];

/** Editable fields per platform, in form order. */
export const POST_FIELDS: Record<Platform, PostField[]> = {
  INSTAGRAM: SOCIAL_FIELDS,
  FACEBOOK: SOCIAL_FIELDS,
  LINKEDIN: SOCIAL_FIELDS,
  TIKTOK: SOCIAL_FIELDS,
  X: SOCIAL_FIELDS,
  GOOGLE_ADS: ["headline", "bodyText", "cta"],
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
