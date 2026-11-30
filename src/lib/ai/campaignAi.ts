import "server-only";
import type { Platform } from "@prisma/client";
import {
  CHAR_LIMITS,
  PLATFORMS,
  type CharLimits,
  PLATFORM_LABELS,
  POST_FIELDS,
  smsBodyLimit,
} from "@/lib/campaignOptions";
import type { AiConfig } from "./config";
import { getAiProvider, type JsonSchema } from "./provider";

export { isRetryableAiError } from "./provider";

export interface CampaignBrief {
  brandName: string;
  prompt: string;
  awareness: { prompt: string };
  imageStyle: string;
  ctaLink: string | null;
  brandColors: string[];
  platforms: Platform[];
  smsLink: string | null | undefined;
  website: string | null;
  brandDescription: string;
  brandAudience: string;
  brandTone: string;
  forbiddenWords: string[];
  preferredCtaStyle: string;
  promptKeywords: string[];
}

export type Variant = "A" | "B";

export interface GeneratedCopy {
  headline: string;
  preheader?: string;
  description?: string;
  bodyText: string;
  hashtags: string;
  cta: string;
}

/** A platform's two text versions. B is missing if the model skipped it. */
export interface GeneratedPost {
  platform: Platform;
  A: GeneratedCopy;
  B?: GeneratedCopy;
}

export interface GeneratedCampaign {
  title: string;
  /** Two distinct visual concepts, for image A and image B. */
  imagePrompts: [string, string];
  posts: GeneratedPost[];
}

interface RawCampaign {
  title: string;
  imagePromptA: string;
  imagePromptB: string;
  posts: (GeneratedCopy & { platform: Platform; variant: Variant })[];
}

type RewriteField =
  | "headline"
  | "preheader"
  | "description"
  | "bodyText"
  | "hashtags"
  | "cta";
type PostText = Partial<Record<RewriteField | "link", string | null>>;

export interface RewriteArgs {
  platform: Platform;
  current: PostText;
  mode: keyof typeof REWRITE_MODES;
  instruction?: string;
  ctx: {
    brandName: string;
    brandDescription?: string | null;
    prompt: string;
    toneOfVoice?: string | null;
    preferredCtaStyle?: string | null;
    forbiddenWords?: string[];
    promptKeywords?: string[];
  };
}

function platformInstructions(b: CampaignBrief): Record<Platform, string> {
  return {
    INSTAGRAM: `Organic feed post: the caption is published as-is under the image. Visual, scroll-stopping caption; first line is the hook. Links in captions are not clickable, so ${
      b.ctaLink ? 'point to "länken i bio" instead of writing the URL' : "never write URLs"
    }. 5-8 relevant hashtags (max 30). headline and cta must be "".`,
    FACEBOOK: `Organic Page post: the text is published as-is above the image. Conversational, community-focused, end with a clear call to action in the text. ${
      b.ctaLink ? `Include the campaign link ${b.ctaLink} once, near the end.` : "Never invent links."
    } 2-3 hashtags. headline and cta must be "".`,
    THREADS:
      'Punchy, conversational text post that invites replies. bodyText strictly max 500 chars. hashtags: at most one topic tag. headline and cta must be "".',
    LINKEDIN: `Organic company Page post: the text is published as-is above the image. Value-driven, structured, credible. Strong hook in the first line (only ~2 lines show before "mer"), short paragraphs. ${
      b.ctaLink ? `Include the campaign link ${b.ctaLink} once, near the end.` : "Never invent links."
    } 3-5 industry hashtags. headline and cta must be "".`,
    TIKTOK: `Organic video caption: short, punchy hook that matches a video spoken to camera. Links in captions are not clickable, so ${
      b.ctaLink ? 'point to "länken i bio" instead of writing the URL' : "never write URLs"
    }. 4-6 hashtags. headline and cta must be "".`,
    YOUTUBE:
      'YouTube Community post shown with the image: talks directly to channel subscribers and ends with a question or poll-style prompt that invites them to vote or comment (e.g. "Vilken skulle du välja – A eller B?"). bodyText max 1500 chars, keep it short. 1-3 hashtags. headline and cta must be "".',
    GOOGLE_ADS:
      'Search ad. headline strictly max 30 chars, bodyText strictly max 90 chars. hashtags must be "".',
    META_ADS:
      'Paid Meta ad shown in Facebook and Instagram feeds, Stories and Reels, so it must work in every placement. bodyText is the primary text above the image (max 125 chars, hook in the first line). headline is shown under the image (strictly max 40 chars). description is the line under the headline (strictly max 30 chars). cta is the button label (max 20 chars, e.g. "Läs mer", "Handla nu"). hashtags must be "".',
    EMAIL:
      'Newsletter/campaign email. headline is the subject line (max 60 chars, makes people open). preheader is the inbox preview text (max 100 chars) that complements the subject without repeating it. bodyText is the full email in plain text: short greeting and short paragraphs leading up to the button. hashtags must be "".',
    SMS: `One marketing text message. ${
      b.smsLink
        ? `The link ${b.smsLink} is added automatically after the text, so do not include it. bodyText strictly max ${smsBodyLimit(b.smsLink)} chars`
        : "No link is added. bodyText strictly max 160 chars"
    }, including the brand name and a clear call to action. Never invent links or discount codes. headline, hashtags and cta must be "".`,
  };
}

function keywordsSection(keywords: string[] | undefined) {
  if (!keywords?.length) return "";
  return `
    PLATFORM KEYWORDS (internal guidance from the platform, not from the customer)
    Where it fits naturally and stays true to the brief, reflect these themes or keywords: ${keywords.join(", ")}.
    Never force them in, never list them, and never mention that you were given keywords.
`;
}

function buildPrompt(b: CampaignBrief) {
  const instructions = platformInstructions(b);
  const platformList = b.platforms
    .map((p, i) => `${i + 1}. ${p}: ${instructions[p]}`)
    .join("\n    ");

  return `
    You are a senior copywriter at a top performance-marketing agency. Write copy that sounds like an experienced human, not like AI.

    BRAND
    - Brand: ${b.brandName}
    - Brand description: ${b.brandDescription || "Not provided."}
    - Brand's usual audience: ${b.brandAudience || "Not provided."}
    - Default brand tone: ${b.brandTone || "Not provided."}
    - Website: ${b.website || "Not provided."}

    CAMPAIGN BRIEF (written by the customer; may cover goal, offer, target group and tone)
    """
    ${b.prompt}
    """
    Read the brief carefully. Use the goal, target group and tone it states; where it says nothing, infer them from the brief and fall back to the brand defaults above.
    - Audience awareness: ${b.awareness.prompt}
    - Campaign link: ${b.ctaLink || "None given; never invent links."}
    - Copywriting framework: Pick the strongest framework for each platform (e.g. AIDA for Facebook, Google Ads and Meta Ads, social proof for LinkedIn, pattern interrupt for TikTok and Threads).

    TITLE
    Also return "title": a short internal campaign name in Swedish (max 60 chars) that summarises the brief, e.g. "Lansering cold brew sommar".

    LANGUAGE
    Write all copy (headline, preheader, description, bodyText, hashtags, cta) in natural, idiomatic Swedish, regardless of the language of the brief. Write like a native Swedish copywriter: no anglicisms or literal translations, Swedish punctuation and capitalisation (only the first word and proper nouns capitalised in headlines). Hashtags in Swedish too, except established brand or English terms.

    PLATFORMS – produce exactly TWO posts for each of these ${b.platforms.length} platforms and no others:
    ${platformList}

    TWO VERSIONS
    For every platform, write version "A" and version "B" (set "variant" accordingly). The user picks one, so make them genuinely different choices: a different hook, angle and framework (e.g. benefit-led vs. curiosity or social proof), not a light rewording. Both versions follow every rule below.

    PREHEADER
    Only EMAIL has a preheader; set it to "" for every other platform.

    DESCRIPTION
    Only META_ADS has a description; set it to "" for every other platform.

    CTA
    Short button label matching the goal. Strict limits: max 20 chars for META_ADS; max 30 chars for GOOGLE_ADS and EMAIL (the email's button). INSTAGRAM, FACEBOOK, THREADS, LINKEDIN, TIKTOK, YOUTUBE and SMS have no button: cta must be "".
    Preferred CTA style: ${b.preferredCtaStyle || "Use a clear, natural call to action that fits the platform and campaign goal."}

    FORBIDDEN WORDS
    Do not use any of these words or phrases in any generated copy: ${
      b.forbiddenWords?.length ? b.forbiddenWords.join(", ") : "None specified."
    }

${keywordsSection(b.promptKeywords)}
    QUALITY RULES
    - Use active verbs and concrete benefits instead of vague adjectives.
    - Never invent facts, statistics, prices, dates, or customer names not in the brief.
    - Each platform must read differently; do not reuse identical sentences across platforms.

    IMAGES
    Also write two English image prompts (max 40 words each), "imagePromptA" and "imagePromptB", for two campaign visuals with clearly different concepts (e.g. product close-up vs. people/lifestyle scene). Both prompts follow these rules:
    - Style: ${b.imageStyle || "Choose the photographic style that best fits the brand and goal."}
    - Colour palette: ${
      b.brandColors?.length
        ? `build the colour scheme around the brand colours ${b.brandColors.join(", ")}. Describe them with natural colour names (e.g. "deep navy", "warm coral") in props, backgrounds, clothing, or lighting.`
        : "choose a cohesive palette that suits the brand and campaign."
    }
    - Specify lighting, mood, and clean negative space for ad framing.
    - No text, letters, logos, or watermarks inside the image.
  `;
}

const responseSchema = (platforms: Platform[]): JsonSchema => ({
  type: "object",
  properties: {
    title: { type: "string" },
    imagePromptA: { type: "string" },
    imagePromptB: { type: "string" },
    posts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          platform: { type: "string", enum: platforms },
          variant: { type: "string", enum: ["A", "B"] },
          headline: { type: "string" },
          preheader: { type: "string" },
          description: { type: "string" },
          bodyText: { type: "string" },
          hashtags: { type: "string" },
          cta: { type: "string" },
        },
        required: [
          "platform",
          "variant",
          "headline",
          "bodyText",
          "hashtags",
          "cta",
        ],
      },
    },
  },
  required: ["title", "imagePromptA", "imagePromptB", "posts"],
});

/** Blanks fields the platform doesn't have, in case the model filled them anyway. */
function platformCopy(platform: Platform, copy: GeneratedCopy): GeneratedCopy {
  const fields: string[] = POST_FIELDS[platform];
  const keep = (f: Exclude<RewriteField, "bodyText">) =>
    fields.includes(f) ? (copy[f] ?? "") : "";
  return {
    headline: keep("headline"),
    preheader: keep("preheader"),
    description: keep("description"),
    bodyText: copy.bodyText ?? "",
    hashtags: keep("hashtags"),
    cta: keep("cta"),
  };
}

export async function generateCampaignCopy(
  brief: CampaignBrief,
  config: AiConfig,
): Promise<GeneratedCampaign> {
  const platforms = PLATFORMS.filter((p) =>
    brief.platforms.includes(p),
  );
  const result = await getAiProvider(config).generateJson<RawCampaign>(
    buildPrompt({ ...brief, platforms }),
    responseSchema(platforms),
  );

  // Group the flat list into A/B per platform, keeping the first of duplicates.
  // If the model returned only one version, that one becomes A.
  const byPlatform = new Map<Platform, Partial<Record<Variant, GeneratedCopy>>>();
  for (const { platform, variant, ...copy } of result.posts ?? []) {
    if (!platforms.includes(platform)) continue;
    const entry = byPlatform.get(platform) ?? {};
    const slot: Variant = variant === "B" && !entry.B ? "B" : entry.A ? "B" : "A";
    if (!entry[slot]) entry[slot] = platformCopy(platform, copy);
    byPlatform.set(platform, entry);
  }

  return {
    title: result.title,
    imagePrompts: [result.imagePromptA ?? "", result.imagePromptB ?? ""],
    posts: platforms.flatMap((platform) => {
      const { A, B } = byPlatform.get(platform) ?? {};
      const first = A ?? B;
      return first ? [{ platform, A: first, B: A ? B : undefined }] : [];
    }),
  };
}

export const REWRITE_MODES = {
  shorter:
    "Make it noticeably shorter and tighter (roughly 40% fewer words) while keeping the core message and call to action.",
  salesy:
    "Make it more persuasive and conversion-focused: sharper benefits, more urgency, a stronger call to action. Stay credible; never invent offers, prices or facts.",
  hook: "Replace the opening hook with a completely different, more scroll-stopping angle. Keep the rest of the message consistent with the new hook.",
  custom: "",
};

const REWRITE_FIELDS: RewriteField[] = [
  "headline",
  "preheader",
  "description",
  "bodyText",
  "hashtags",
  "cta",
];

function buildRewritePrompt({
  platform,
  current,
  mode,
  instruction,
  ctx,
}: RewriteArgs) {
  const fields = (POST_FIELDS[platform] as string[]).filter((f): f is RewriteField =>
    REWRITE_FIELDS.includes(f as RewriteField),
  );
  const limits: CharLimits = CHAR_LIMITS[platform];
  const bodyLimit =
    platform === "SMS" ? smsBodyLimit(current.link) : limits.body;
  const limitLines = [
    limits.headline && `- headline: max ${limits.headline} chars`,
    limits.preheader && `- preheader: max ${limits.preheader} chars`,
    limits.description && `- description: max ${limits.description} chars`,
    bodyLimit && `- bodyText: max ${bodyLimit} chars`,
    limits.cta && `- cta: max ${limits.cta} chars`,
  ].filter(Boolean);
  const task = [REWRITE_MODES[mode], instruction].filter(Boolean).join(" ");

  return `
    You are a senior Swedish copywriter. Rewrite ONE existing ${PLATFORM_LABELS[platform]} post for the brand below.

    TASK
    ${task}

    BRAND CONTEXT
    - Brand: ${ctx.brandName}
    - Brand description: ${ctx.brandDescription || "Not provided."}
    - Campaign brief: ${ctx.prompt}
    - Default brand tone (unless the brief says otherwise): ${ctx.toneOfVoice || "Professional and engaging."}
    - Preferred CTA style: ${ctx.preferredCtaStyle || "Clear and natural."}
    - Forbidden words (never use): ${ctx.forbiddenWords?.length ? ctx.forbiddenWords.join(", ") : "None."}

    CURRENT POST (JSON)
    ${JSON.stringify(Object.fromEntries(fields.map((f) => [f, current[f] ?? ""])))}

${keywordsSection(ctx.promptKeywords)}
    RULES
    - Return only these fields: ${fields.join(", ")}. Set any other field to "".
    - Strict character limits:
    ${limitLines.join("\n    ")}
    - Natural, idiomatic Swedish, as written by a native copywriter.
    - Never invent facts, statistics, prices, dates, discount codes or links.
    ${platform === "SMS" ? "- Do not include a link; it is added automatically." : ""}
  `;
}

const REWRITE_SCHEMA: JsonSchema = {
  type: "object",
  properties: Object.fromEntries(
    REWRITE_FIELDS.map((f) => [f, { type: "string" } as const]),
  ),
  required: ["bodyText"],
};

export async function rewritePost(
  args: RewriteArgs,
  config: AiConfig,
): Promise<PostText> {
  const result = await getAiProvider(config).generateJson<PostText>(
    buildRewritePrompt(args),
    REWRITE_SCHEMA,
  );
  const fields: string[] = POST_FIELDS[args.platform];
  return Object.fromEntries(
    REWRITE_FIELDS.filter((f) => fields.includes(f) && result[f] != null).map(
      (f) => [f, String(result[f]).trim()],
    ),
  );
}

export async function generateCampaignImage(
  prompt: string,
  config: AiConfig,
  { seed, timeoutMs = 15_000 }: { seed?: number; timeoutMs?: number } = {},
): Promise<Buffer | null> {
  const fullPrompt = `${prompt}. Clean commercial visual, high resolution, no text or watermarks.`;

  const image = await getAiProvider(config).generateImage(fullPrompt);
  if (image) return image;

  try {
    const params = new URLSearchParams({
      width: "800",
      height: "800",
      nologo: "true",
    });
    if (seed !== undefined) params.set("seed", String(seed));

    const res = await fetch(
      `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?${params}`,
      { signal: AbortSignal.timeout(timeoutMs) },
    );
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  } catch (fallbackErr) {
    console.warn("[ai] Fallback image generation failed:", fallbackErr);
    return null;
  }
}
