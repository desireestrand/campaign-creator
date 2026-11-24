export const AI_PROVIDERS = ["GEMINI"] as const;
export type AiProviderId = (typeof AI_PROVIDERS)[number];

export const GEMINI_TEXT_MODELS = [
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (bäst kvalitet)" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (snabbast)" },
] as const;

export type GeminiTextModel = (typeof GEMINI_TEXT_MODELS)[number]["id"];

export const isKnownTextModel = (id: string): id is GeminiTextModel =>
  GEMINI_TEXT_MODELS.some((m) => m.id === id);

export const DEFAULT_TEXT_MODELS: GeminiTextModel[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
];
