import { GoogleGenAI, Type } from "@google/genai";
import { Platform } from "@prisma/client";
import {
  CHAR_LIMITS,
  PLATFORM_LABELS,
  POST_FIELDS,
  smsBodyLimit,
} from "./campaignOptions";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { timeout: 90_000 },
});

const TEXT_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
const IMAGE_MODELS = [
  "gemini-3.1-flash-image-preview",
  "gemini-2.5-flash-image",
];
const ATTEMPTS_PER_MODEL = 2;
const RETRYABLE = new Set([429, 500, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function isRetryableAiError(error) {
  return RETRYABLE.has(error?.status ?? 0);
}

function buildPrompt(b) {
  return `
    You are a senior copywriter at a top performance-marketing agency. Write copy that sounds like an experienced human, not like AI.

    BRIEF
    - Brand: ${b.orgName}
    - Brand description: ${b.brandDescription || "Not provided."}
    - Brand's usual audience: ${b.brandAudience || "Not provided."}
    - Default brand tone: ${b.brandTone || "Not provided."}
    - Website: ${b.website || "Not provided."}
    - Campaign: ${b.description}
    - Goal: ${b.goal || "Infer the most likely campaign goal from the brief."}
    - Target group: ${b.targetGroup || "Infer the most likely audience from the brief."}
    - Audience awareness: ${b.awareness.prompt}
    - Tone of voice: ${b.tone || "Infer a fitting tone from the brand and brief; default to professional and engaging."}
    - Copywriting framework: ${b.framework.prompt}

    LANGUAGE
    Write all copy (headline, preheader, bodyText, hashtags, cta) in natural, idiomatic Swedish, regardless of the language of the brief. Write like a native Swedish copywriter: no anglicisms or literal translations, Swedish punctuation and capitalisation (only the first word and proper nouns capitalised in headlines). Hashtags in Swedish too, except established brand or English terms.

    PLATFORMS – produce exactly ONE post per platform:
    1. INSTAGRAM: Visual, scroll-stopping caption; first line is the hook. 5-8 relevant hashtags.
    2. FACEBOOK: Conversational, community-focused. Clear headline, engaging body text, 2-3 hashtags.
    3. X: Punchy and conversational. headline max 60 chars. bodyText + hashtags must fit in 280 chars. 1-2 hashtags.
    4. TIKTOK: Short, punchy hook spoken to camera. 4-6 hashtags.
    5. LINKEDIN: Value-driven, structured, credible. Strong hook headline, short paragraphs, 3-5 industry hashtags.
    6. GOOGLE_ADS: Search ad. headline strictly max 30 chars, bodyText strictly max 90 chars. hashtags must be "".
    7. EMAIL: Newsletter/campaign email. headline is the subject line (max 60 chars, makes people open). preheader is the inbox preview text (max 100 chars) that complements the subject without repeating it. bodyText is the full email in plain text: short greeting and short paragraphs leading up to the button. hashtags must be "".
    8. SMS: One marketing text message. ${
      b.smsLink
        ? `The link ${b.smsLink} is added automatically after the text, so do not include it. bodyText strictly max ${smsBodyLimit(b.smsLink)} chars`
        : "No link is added. bodyText strictly max 160 chars"
    }, including the brand name and a clear call to action. Never invent links or discount codes. headline, hashtags and cta must be "".

    PREHEADER
    Only EMAIL has a preheader; set it to "" for every other platform.

    CTA
    Short button label matching the goal. Strict limits: max 20 chars for INSTAGRAM, FACEBOOK, TIKTOK, LINKEDIN; max 30 chars for GOOGLE_ADS, X and EMAIL (the email's button). SMS has no button: cta must be "".
    Preferred CTA style: ${b.preferredCtaStyle || "Use a clear, natural call to action that fits the platform and campaign goal."}

    FORBIDDEN WORDS
    Do not use any of these words or phrases in any generated copy: ${
      b.forbiddenWords?.length ? b.forbiddenWords.join(", ") : "None specified."
    }

    QUALITY RULES
    - Use active verbs and concrete benefits instead of vague adjectives.
    - Never invent facts, statistics, prices, dates, or customer names not in the brief.
    - Each platform must read differently; do not reuse identical sentences across platforms.

    IMAGE
    Also write an English "imagePrompt" (max 40 words) for one campaign visual:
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

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    imagePrompt: { type: Type.STRING },
    posts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          platform: { type: Type.STRING, enum: Object.values(Platform) },
          headline: { type: Type.STRING },
          preheader: { type: Type.STRING },
          bodyText: { type: Type.STRING },
          hashtags: { type: Type.STRING },
          cta: { type: Type.STRING },
        },
        required: ["platform", "headline", "bodyText", "hashtags", "cta"],
      },
    },
  },
  required: ["imagePrompt", "posts"],
};

export function generateCampaignCopy(brief) {
  return generateJson(buildPrompt(brief), RESPONSE_SCHEMA);
}

async function generateJson(prompt, responseSchema) {
  let lastError;

  for (const model of TEXT_MODELS) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema,
          },
        });
        if (response.text) return JSON.parse(response.text);
      } catch (err) {
        lastError = err;
        console.warn(`[ai] Model ${model} failed (attempt ${attempt})`, err);
        if (!isRetryableAiError(err) || attempt === ATTEMPTS_PER_MODEL) break;
        await sleep(2000 * attempt);
      }
    }
  }

  throw lastError ?? new Error("All Gemini text models failed");
}

export const REWRITE_MODES = {
  shorter:
    "Make it noticeably shorter and tighter (roughly 40% fewer words) while keeping the core message and call to action.",
  salesy:
    "Make it more persuasive and conversion-focused: sharper benefits, more urgency, a stronger call to action. Stay credible; never invent offers, prices or facts.",
  hook: "Replace the opening hook with a completely different, more scroll-stopping angle. Keep the rest of the message consistent with the new hook.",
  custom: "",
};

const REWRITE_FIELDS = ["headline", "preheader", "bodyText", "hashtags", "cta"];

function buildRewritePrompt({ platform, current, mode, instruction, ctx }) {
  const fields = (POST_FIELDS[platform] ?? []).filter((f) =>
    REWRITE_FIELDS.includes(f),
  );
  const limits = CHAR_LIMITS[platform] ?? {};
  const bodyLimit =
    platform === "SMS" ? smsBodyLimit(current.link) : limits.body;
  const limitLines = [
    limits.headline && `- headline: max ${limits.headline} chars`,
    limits.preheader && `- preheader: max ${limits.preheader} chars`,
    bodyLimit && `- bodyText: max ${bodyLimit} chars`,
    limits.cta && `- cta: max ${limits.cta} chars`,
  ].filter(Boolean);
  const task = [REWRITE_MODES[mode], instruction].filter(Boolean).join(" ");

  return `
    You are a senior Swedish copywriter. Rewrite ONE existing ${PLATFORM_LABELS[platform]} post for the brand below.

    TASK
    ${task}

    BRAND CONTEXT
    - Brand: ${ctx.orgName}
    - Brand description: ${ctx.brandDescription || "Not provided."}
    - Campaign: ${ctx.description}
    - Target group: ${ctx.targetGroup}
    - Tone of voice: ${ctx.tonality || ctx.toneOfVoice || "Professional and engaging."}
    - Preferred CTA style: ${ctx.preferredCtaStyle || "Clear and natural."}
    - Forbidden words (never use): ${ctx.forbiddenWords?.length ? ctx.forbiddenWords.join(", ") : "None."}

    CURRENT POST (JSON)
    ${JSON.stringify(Object.fromEntries(fields.map((f) => [f, current[f] ?? ""])))}

    RULES
    - Return only these fields: ${fields.join(", ")}. Set any other field to "".
    - Strict character limits:
    ${limitLines.join("\n    ")}
    - Natural, idiomatic Swedish, as written by a native copywriter.
    - Never invent facts, statistics, prices, dates, discount codes or links.
    ${platform === "SMS" ? "- Do not include a link; it is added automatically." : ""}
  `;
}

const REWRITE_SCHEMA = {
  type: Type.OBJECT,
  properties: Object.fromEntries(
    REWRITE_FIELDS.map((f) => [f, { type: Type.STRING }]),
  ),
  required: ["bodyText"],
};

export async function rewritePost(args) {
  const result = await generateJson(buildRewritePrompt(args), REWRITE_SCHEMA);
  const fields = POST_FIELDS[args.platform] ?? [];
  return Object.fromEntries(
    REWRITE_FIELDS.filter((f) => fields.includes(f) && result[f] != null).map(
      (f) => [f, String(result[f]).trim()],
    ),
  );
}

export async function generateCampaignImage(
  prompt,
  { seed, timeoutMs = 15_000 } = {},
) {
  const fullPrompt = `${prompt}. Clean commercial visual, high resolution, no text or watermarks.`;

  for (const model of IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: fullPrompt,
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const imagePart = parts.find((p) => p.inlineData?.data);
      if (imagePart?.inlineData?.data) {
        return Buffer.from(imagePart.inlineData.data, "base64");
      }
    } catch (err) {
      console.warn(
        `[ai] Gemini image model ${model} unavailable (${err?.status ?? "err"}), falling back...`,
      );
    }
  }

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
