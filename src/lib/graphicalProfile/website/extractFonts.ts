import "server-only";

import type {
  FontRole,
  ProfileFont,
  ProfileFontSizes,
  ProfileLineHeights,
} from "../types";
import type { CssDeclaration, CssStyleRule, ParsedCss } from "./cssRules";
import type { Tally } from "./cssTargets";
import {
  BODY_HINT,
  bump,
  BUTTON_HINT,
  CANONICAL_BUTTON,
  H1_HINT,
  HEADING_HINT,
  LABEL_HINT,
  matchesControl,
  mode,
  PX_PER_EM,
  splitTokens,
  toPx,
} from "./cssTargets";
import { resolveVars } from "./cssVars";

const MAX_FONTS = 8;

const GENERIC_FAMILIES = new Set([
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "ui-rounded",
  "math",
  "emoji",
  "fangsong",
  "-apple-system",
  "blinkmacsystemfont",
  "inherit",
  "initial",
  "unset",
]);

function stripQuotes(family: string): string {
  return family
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

function primaryFamily(value: string): string | null {
  const first = stripQuotes(value.split(",")[0] ?? "");
  if (!first || GENERIC_FAMILIES.has(first.toLowerCase())) {
    return null;
  }
  return first;
}

function roleFromSelectors(selectors: string[]): FontRole | null {
  const joined = selectors.join(" ").toLowerCase();
  if (HEADING_HINT.test(joined)) {
    return "heading";
  }
  if (BODY_HINT.test(joined)) {
    return "body";
  }
  return null;
}

function fontFileUrls(
  fontFaces: CssDeclaration[][],
  baseUrl: string,
): Map<string, string> {
  const urls = new Map<string, string>();
  for (const declarations of fontFaces) {
    const family = declarations.find(
      (d) => d.property === "font-family",
    )?.value;
    const src = declarations.find((d) => d.property === "src")?.value;
    if (!family || !src) {
      continue;
    }
    const href = /url\(\s*["']?([^"'\s)]+)["']?\s*\)/i.exec(src)?.[1];
    if (!href) {
      continue;
    }
    try {
      urls.set(stripQuotes(family).toLowerCase(), new URL(href, baseUrl).href);
    } catch {
      // ignore unresolvable src
    }
  }
  return urls;
}

type CollectedFamily = { family: string; roles: Set<FontRole> };

function collectFamilies(
  styleRules: CssStyleRule[],
): Map<string, CollectedFamily> {
  const found = new Map<string, CollectedFamily>();
  for (const rule of styleRules) {
    const value = rule.declarations.find(
      (d) => d.property === "font-family",
    )?.value;
    const family = value ? primaryFamily(value) : null;
    if (!family) {
      continue;
    }
    const key = family.toLowerCase();
    const entry = found.get(key) ?? { family, roles: new Set<FontRole>() };
    const role = roleFromSelectors(rule.selectors);
    if (role) {
      entry.roles.add(role);
    }
    found.set(key, entry);
  }
  return found;
}

function resolveRole(roles: Set<FontRole>): FontRole {
  if (roles.has("heading")) {
    return "heading";
  }
  if (roles.has("body")) {
    return "body";
  }
  return "other";
}

const SIZE_RANGE: Record<keyof ProfileFontSizes, readonly [number, number]> = {
  general: [10, 32],
  heading: [12, 96],
  button: [8, 32],
  form: [8, 32],
};

function collectFontSizes(
  styleRules: CssStyleRule[],
  varMap: Map<string, string> | undefined,
  canonicalOnly: boolean,
  rootPx: number,
): ProfileFontSizes {
  const hints = {
    h1: H1_HINT,
    heading: HEADING_HINT,
    button: canonicalOnly ? CANONICAL_BUTTON : BUTTON_HINT,
    label: LABEL_HINT,
    body: BODY_HINT,
  };
  const tallies = {
    general: new Map() as Tally<number>,
    heading: new Map() as Tally<number>,
    h1: new Map() as Tally<number>,
    button: new Map() as Tally<number>,
    form: new Map() as Tally<number>,
  };

  for (const rule of styleRules) {
    const declared = rule.declarations.find(
      (d) => d.property === "font-size",
    )?.value;
    if (!declared) {
      continue;
    }
    const value = varMap ? resolveVars(declared, varMap) : declared;
    const px = toPx(splitTokens(value)[0] ?? "", rootPx);
    if (px === null || px <= 0) {
      continue;
    }
    const size = Math.round(px);
    if (matchesControl(hints.h1, rule.selectors, canonicalOnly)) {
      bump(tallies.h1, size);
    }
    if (matchesControl(hints.heading, rule.selectors, canonicalOnly)) {
      bump(tallies.heading, size);
    }
    if (matchesControl(hints.button, rule.selectors, canonicalOnly)) {
      bump(tallies.button, size);
    }
    if (matchesControl(hints.label, rule.selectors, canonicalOnly)) {
      bump(tallies.form, size);
    }
    if (matchesControl(hints.body, rule.selectors, canonicalOnly)) {
      bump(tallies.general, size);
    }
  }

  const pick = (
    part: keyof ProfileFontSizes,
    tally: Tally<number>,
  ): number | null => {
    const size = mode(tally);
    const [min, max] = SIZE_RANGE[part];
    return size !== null && size >= min && size <= max ? size : null;
  };

  return {
    general: pick("general", tallies.general),
    heading: pick("heading", tallies.h1) ?? pick("heading", tallies.heading),
    button: pick("button", tallies.button),
    form: pick("form", tallies.form),
  };
}

export function extractFontSizes(
  styleRules: CssStyleRule[],
  varMap?: Map<string, string>,
  rootPx: number = PX_PER_EM,
): ProfileFontSizes {
  const canonical = collectFontSizes(styleRules, varMap, true, rootPx);
  const wide = collectFontSizes(styleRules, varMap, false, rootPx);
  return {
    general: canonical.general ?? wide.general,
    heading: canonical.heading ?? wide.heading,
    button: canonical.button ?? wide.button,
    form: canonical.form ?? wide.form,
  };
}

const LINE_HEIGHT_RANGE: readonly [number, number] = [0.8, 2.5];

export function extractLineHeights(
  styleRules: CssStyleRule[],
  varMap?: Map<string, string>,
  rootPx: number = PX_PER_EM,
): ProfileLineHeights {
  const tallies = {
    general: new Map() as Tally<number>,
    heading: new Map() as Tally<number>,
    h1: new Map() as Tally<number>,
  };

  for (const rule of styleRules) {
    const declared = rule.declarations.find(
      (d) => d.property === "line-height",
    )?.value;
    if (!declared) {
      continue;
    }
    const raw = varMap ? resolveVars(declared, varMap) : declared;
    const token = splitTokens(raw)[0] ?? "";
    let ratio = /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token)
      ? Number.parseFloat(token)
      : null;
    if (ratio === null) {
      const px = toPx(token, rootPx);
      const declaredSize =
        rule.declarations.find((d) => d.property === "font-size")?.value ?? "";
      const sizeValue = varMap
        ? resolveVars(declaredSize, varMap)
        : declaredSize;
      const fontSize = toPx(splitTokens(sizeValue)[0] ?? "", rootPx);
      ratio =
        px !== null && fontSize !== null && fontSize > 0 ? px / fontSize : null;
    }
    if (
      ratio === null ||
      ratio < LINE_HEIGHT_RANGE[0] ||
      ratio > LINE_HEIGHT_RANGE[1]
    ) {
      continue;
    }
    const rounded = Math.round(ratio * 100) / 100;
    if (matchesControl(H1_HINT, rule.selectors)) {
      bump(tallies.h1, rounded);
    }
    if (matchesControl(HEADING_HINT, rule.selectors)) {
      bump(tallies.heading, rounded);
    }
    if (matchesControl(BODY_HINT, rule.selectors)) {
      bump(tallies.general, rounded);
    }
  }

  return {
    general: mode(tallies.general),
    heading: mode(tallies.h1) ?? mode(tallies.heading),
  };
}

export function extractFonts(
  parsed: ParsedCss,
  baseUrl: string,
): ProfileFont[] {
  const families = collectFamilies(parsed.styleRules);
  const fileUrls = fontFileUrls(parsed.fontFaces, baseUrl);

  const fonts: ProfileFont[] = [...families.values()].map(
    ({ family, roles }) => ({
      family,
      role: resolveRole(roles),
      srcUrl: fileUrls.get(family.toLowerCase()) ?? null,
    }),
  );

  const rolePriority: Record<FontRole, number> = {
    heading: 0,
    body: 1,
    other: 2,
  };
  fonts.sort((a, b) => rolePriority[a.role] - rolePriority[b.role]);

  return fonts.slice(0, MAX_FONTS);
}
