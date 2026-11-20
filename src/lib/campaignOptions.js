export const PLATFORMS = [
  "INSTAGRAM",
  "FACEBOOK",
  "X",
  "TIKTOK",
  "LINKEDIN",
  "GOOGLE_ADS",
  "EMAIL",
  "SMS",
];

export const PLATFORM_LABELS = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  LINKEDIN: "LinkedIn",
  GOOGLE_ADS: "Google Ads",
  TIKTOK: "TikTok",
  X: "X",
  EMAIL: "E-post",
  SMS: "SMS",
};

export const CHAR_LIMITS = {
  INSTAGRAM: { headline: 100, body: 2200, cta: 20 },
  FACEBOOK: { headline: 120, body: 5000, cta: 20 },
  LINKEDIN: { headline: 150, body: 3000, cta: 20 },
  GOOGLE_ADS: { headline: 30, body: 90, cta: 30 },
  TIKTOK: { headline: 100, body: 2200, cta: 20 },
  X: { headline: 60, body: 280, cta: 30 },
  EMAIL: { headline: 60, preheader: 100, body: 5000, cta: 30 },
  SMS: { body: 160 },
};

export function smsBodyLimit(link) {
  return CHAR_LIMITS.SMS.body - (link ? link.length + 1 : 0);
}

const SOCIAL_FIELDS = ["headline", "bodyText", "cta", "hashtags"];

export const POST_FIELDS = {
  INSTAGRAM: SOCIAL_FIELDS,
  FACEBOOK: SOCIAL_FIELDS,
  LINKEDIN: SOCIAL_FIELDS,
  TIKTOK: SOCIAL_FIELDS,
  X: SOCIAL_FIELDS,
  GOOGLE_ADS: ["headline", "bodyText", "cta"],
  EMAIL: ["headline", "preheader", "bodyText", "cta"],
  SMS: ["bodyText", "link"],
};

export const FRAMEWORKS = [
  {
    id: "auto",
    label: "Automatiskt per plattform",
    prompt:
      "Pick the strongest copywriting framework for each platform (e.g. AIDA for Facebook and Google Ads, social proof for LinkedIn, pattern interrupt for TikTok and X).",
  },
  {
    id: "aida",
    label: "AIDA (Uppmärksamhet, Intresse, Begär, Handling)",
    prompt:
      "AIDA: grab Attention, build Interest, create Desire, end with a clear Action.",
  },
  {
    id: "pas",
    label: "PAS (Problem, Förstärkning, Lösning)",
    prompt:
      "PAS: name the customer's problem, agitate it briefly, then present the product as the solution.",
  },
  {
    id: "bab",
    label: "BAB (Före, Efter, Brygga)",
    prompt:
      "BAB: contrast life before and after, with the brand as the bridge between them.",
  },
  {
    id: "proof",
    label: "Socialt bevis / Auktoritet",
    prompt:
      "Social proof / authority: lead with credibility. Never invent numbers, reviews, or customers.",
  },
  {
    id: "contrarian",
    label: "Motsägelse / Mönsterbrott",
    prompt:
      "Contrarian / pattern interrupt: challenge a common belief in the first sentence to stop the scroll.",
  },
];

export const AWARENESS = [
  {
    id: "cold",
    label: "Kall målgrupp",
    prompt:
      "Cold audience that does not know the brand: educate, use curiosity hooks and low-friction asks.",
  },
  {
    id: "warm",
    label: "Varm målgrupp / Retargeting",
    prompt:
      "Warm audience that already knows the brand: give proof, handle objections and add urgency.",
  },
];

export function pick(options, id) {
  return options.find((o) => o.id === id) ?? options[0];
}
