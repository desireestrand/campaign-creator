import "server-only";

import {
  classifyColors,
  contrastRatio,
  normalizeColor,
  readableTextOn,
} from "../color";
import type { ProfileColor } from "../types";
import type { CssStyleRule, ParsedCss } from "./cssRules";
import { buildVarMap, declarationColor, resolveVars } from "./cssVars";

const MAX_COLORS = 12;
const THEME_COLOR_WEIGHT = 6;

const PROPERTY_WEIGHT: Record<string, number> = {
  color: 3,
  background: 3,
  "background-color": 3,
  fill: 2,
  stroke: 1,
  border: 1,
  "border-color": 1,
  "outline-color": 1,
  "box-shadow": 0.5,
};

const BRAND_TOKEN = /primary|secondary|accent|brand/;

const BRAND_HINT = /brand|primary|secondary|accent|logo/;
const STRUCTURAL_HINT = /header|nav|footer|hero|banner|masthead/;
const INTERACTIVE_HINT =
  /button|\.btn|\[type=["']?submit|(?:^|[\s>,~+])a(?:[\s.:#[]|$)|\blink\b/;
const BUTTON_HINT = /button|\.btn\b|\[type=["']?submit/;
const INTERACTION_STATE = /:hover|:focus(?:-within|-visible)?|:active/;
const INTERACTION_STATE_DAMPING = 0.35;
const SELECTOR_TOKEN = /[.#][\w-]+/g;
const UNUSED_ON_PAGE_PENALTY = 0.15;

function selectorWeight(selectors: string[]): number {
  const joined = selectors.join(" ").toLowerCase();
  const base = restingSelectorWeight(joined);
  return INTERACTION_STATE.test(joined)
    ? base * INTERACTION_STATE_DAMPING
    : base;
}

function pageUsageWeight(
  selectors: string[],
  usedTokens: ReadonlySet<string> | null,
): number {
  if (!usedTokens) {
    return 1;
  }
  const tokens = selectors.join(" ").toLowerCase().match(SELECTOR_TOKEN);
  if (!tokens) {
    return 1;
  }
  return tokens.some((t) => usedTokens.has(t)) ? 1 : UNUSED_ON_PAGE_PENALTY;
}

function restingSelectorWeight(joined: string): number {
  if (BRAND_HINT.test(joined) || INTERACTIVE_HINT.test(joined)) {
    return 3;
  }
  if (STRUCTURAL_HINT.test(joined)) {
    return 2;
  }
  if (/(?:^|[\s>,~+])body(?:[\s.:#[]|$)/.test(joined)) {
    return 1.5;
  }
  return 1;
}

function customPropertyWeight(property: string): number {
  if (/primary|brand/.test(property)) {
    return 5;
  }
  if (/secondary|accent/.test(property)) {
    return 4;
  }
  if (/colou?r/.test(property)) {
    return 2;
  }
  if (/hsl|rgb/.test(property)) {
    return 2;
  }
  return 0;
}

function accumulate(
  weights: Map<string, number>,
  hex: string,
  weight: number,
): void {
  if (weight > 0) {
    weights.set(hex, (weights.get(hex) ?? 0) + weight);
  }
}

const PAIRED_BUTTON_WEIGHT = 3;
const BUTTON_TEXT_TOKEN_WEIGHT = 6;

const ROOT_SELECTOR = /^(?::root|html|body|\*|:host)\b/;
const BUTTON_TEXT_TOKEN = /button|btn/;
const TEXT_TOKEN_SUFFIX = /(?:text|colou?r|label|fg|foreground)$/;
const VARIANT_TOKEN =
  /hover|active|focus|disabled|visited|secondary|tertiary|quaternary|outline|inverted|ghost|link|danger|success|warning|dark|light/;
const MIN_BUTTON_TEXT_CONTRAST = 3;

type ButtonTextCandidate = {
  weight: number;
  backgrounds: Set<string>;
};

function scoreButtonTextTokens(
  rule: CssStyleRule,
  candidates: Map<string, ButtonTextCandidate>,
  varMap: Map<string, string>,
): void {
  for (const { property, value } of rule.declarations) {
    if (!property.startsWith("--") || VARIANT_TOKEN.test(property)) {
      continue;
    }
    if (
      !BUTTON_TEXT_TOKEN.test(property) ||
      !TEXT_TOKEN_SUFFIX.test(property)
    ) {
      continue;
    }
    const hex = declarationColor(property, resolveVars(value, varMap));
    if (!hex) {
      continue;
    }
    const candidate = candidates.get(hex) ?? {
      weight: 0,
      backgrounds: new Set<string>(),
    };
    candidate.weight += BUTTON_TEXT_TOKEN_WEIGHT;
    candidates.set(hex, candidate);
  }
}

function scoreButtonTextRule(
  rule: CssStyleRule,
  candidates: Map<string, ButtonTextCandidate>,
  varMap: Map<string, string>,
  usedTokens: ReadonlySet<string> | null,
): void {
  const joined = rule.selectors.join(" ").toLowerCase();
  if (INTERACTION_STATE.test(joined)) {
    return;
  }
  if (rule.selectors.some((s) => ROOT_SELECTOR.test(s.trim().toLowerCase()))) {
    scoreButtonTextTokens(rule, candidates, varMap);
    return;
  }
  if (!BUTTON_HINT.test(joined)) {
    return;
  }

  let textHex: string | null = null;
  let backgroundHex: string | null = null;
  for (const { property, value } of rule.declarations) {
    if (property === "color") {
      textHex =
        declarationColor(property, resolveVars(value, varMap)) ?? textHex;
    } else if (property === "background" || property === "background-color") {
      backgroundHex =
        declarationColor(property, resolveVars(value, varMap)) ?? backgroundHex;
    }
  }
  if (!textHex) {
    return;
  }

  const usage = pageUsageWeight(rule.selectors, usedTokens);
  const candidate = candidates.get(textHex) ?? {
    weight: 0,
    backgrounds: new Set<string>(),
  };
  candidate.weight += usage * (backgroundHex ? PAIRED_BUTTON_WEIGHT : 1);
  if (backgroundHex) {
    candidate.backgrounds.add(backgroundHex);
  }
  candidates.set(textHex, candidate);
}

function pickButtonTextHex(
  candidates: Map<string, ButtonTextCandidate>,
  primary: string | null,
): { hex: string; weight: number } | null {
  const ranked = [...candidates.entries()]
    .map(([hex, candidate]) => ({ hex, ...candidate }))
    .sort((a, b) => b.weight - a.weight);

  if (!primary) {
    const best = ranked[0];
    return best ? { hex: best.hex, weight: best.weight } : null;
  }

  const onPrimary = ranked.find((c) => c.backgrounds.has(primary));
  if (onPrimary) {
    return { hex: onPrimary.hex, weight: onPrimary.weight };
  }

  const legible = ranked.find(
    (c) => contrastRatio(c.hex, primary) >= MIN_BUTTON_TEXT_CONTRAST,
  );
  if (legible) {
    return { hex: legible.hex, weight: legible.weight };
  }
  return ranked.length > 0
    ? { hex: readableTextOn(primary), weight: ranked[0]!.weight }
    : null;
}

function scoreRule(
  rule: CssStyleRule,
  weights: Map<string, number>,
  varMap: Map<string, string>,
  paletteHexes: Set<string>,
  usedTokens: ReadonlySet<string> | null,
): void {
  const selWeight = selectorWeight(rule.selectors);
  const usage = pageUsageWeight(rule.selectors, usedTokens);
  for (const { property, value } of rule.declarations) {
    const isCustom = property.startsWith("--");
    const base = isCustom
      ? customPropertyWeight(property)
      : PROPERTY_WEIGHT[property];
    if (base === undefined || base === 0) {
      continue;
    }
    const hex = declarationColor(property, resolveVars(value, varMap));
    if (hex) {
      accumulate(weights, hex, base * (isCustom ? 1 : selWeight) * usage);
      if (isCustom && BRAND_TOKEN.test(property)) {
        paletteHexes.add(hex);
      }
    }
  }
}

export function rankColors(
  parsed: ParsedCss,
  themeColor: string | null,
  usedTokens: ReadonlySet<string> | null = null,
): ProfileColor[] {
  const weights = new Map<string, number>();
  const paletteHexes = new Set<string>();
  const varMap = buildVarMap(parsed.styleRules);

  const themeHex = themeColor ? normalizeColor(themeColor) : null;
  if (themeHex) {
    accumulate(weights, themeHex, THEME_COLOR_WEIGHT);
  }

  const buttonTextCandidates = new Map<string, ButtonTextCandidate>();
  for (const rule of parsed.styleRules) {
    scoreRule(rule, weights, varMap, paletteHexes, usedTokens);
    scoreButtonTextRule(rule, buttonTextCandidates, varMap, usedTokens);
  }

  const sorted = [...weights.entries()]
    .map(([hex, prominence]) => ({ hex, prominence }))
    .sort((a, b) => b.prominence - a.prominence);

  const top = sorted.slice(0, MAX_COLORS);
  const seen = new Set(top.map((c) => c.hex));
  const missingPalette = sorted.filter(
    (c) => paletteHexes.has(c.hex) && !seen.has(c.hex),
  );

  const classified = classifyColors([...top, ...missingPalette], paletteHexes);

  const primary = classified.find((c) => c.role === "primary")?.hex ?? null;
  const buttonText = pickButtonTextHex(buttonTextCandidates, primary);
  if (buttonText) {
    classified.push({
      hex: buttonText.hex,
      role: "buttonText",
      prominence: buttonText.weight,
    });
  }

  return classified;
}
