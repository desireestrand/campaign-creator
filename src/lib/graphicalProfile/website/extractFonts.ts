import "server-only";

import type { FontRole, ProfileFont } from "../types";
import type { CssDeclaration, CssStyleRule, ParsedCss } from "./cssRules";

const HEADING_HINT =
  /(?:^|[\s>,~+])h[1-6](?:[\s.:#[]|$)|title|heading|display|hero/;
const BODY_HINT = /(?:^|[\s>,~+])(?:body|p)(?:[\s.:#[]|$)|paragraph|prose/;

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
