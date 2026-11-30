import "server-only";

import type { CssStyleRule } from "./cssRules";
import { buildVarMap, declarationColor, resolveVars } from "./cssVars";
import { LOGO_HINT, THIRD_PARTY_MARK } from "./logoHints";

const PAINT_PROPERTIES = new Set([
  "background-image",
  "background",
  "mask-image",
  "-webkit-mask-image",
  "mask",
  "content",
]);

const CSS_URL = /url\(\s*(?:"([^"]+)"|'([^']+)'|([^)\s]+))\s*\)/i;
const SPRITE_FILE = /sprite|icons?[-_.]|iconfont/i;

const MAX_CSS_LOGOS = 4;

export type CssStyleSheet = {
  rules: CssStyleRule[];
  href: string;
};

function selectorNamesLogo(selectors: string[]): boolean {
  const joined = selectors.join(" ").toLowerCase();
  return LOGO_HINT.test(joined) && !THIRD_PARTY_MARK.test(joined);
}

export function extractCssLogos(sheets: CssStyleSheet[]): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();

  for (const { rules, href } of sheets) {
    for (const rule of rules) {
      if (!selectorNamesLogo(rule.selectors)) {
        continue;
      }
      for (const { property, value } of rule.declarations) {
        if (!PAINT_PROPERTIES.has(property)) {
          continue;
        }
        const match = CSS_URL.exec(value);
        const raw = match?.[1] ?? match?.[2] ?? match?.[3];
        if (!raw || SPRITE_FILE.test(raw)) {
          continue;
        }
        try {
          const absolute = new URL(raw, href).href;
          if (!seen.has(absolute)) {
            seen.add(absolute);
            urls.push(absolute);
          }
        } catch {
          // unresolvable url() — skip
        }
      }
    }
  }

  return urls.slice(0, MAX_CSS_LOGOS);
}

const TINT_PROPERTIES = new Set(["color", "fill"]);

function selectorNamesMark(selectors: string[]): boolean {
  const joined = selectors.join(" ").toLowerCase();
  return /logo|wordmark/.test(joined) && !THIRD_PARTY_MARK.test(joined);
}

export function extractCssLogoTint(sheets: CssStyleSheet[]): string | null {
  const varMap = buildVarMap(sheets.flatMap((s) => s.rules));

  for (const { rules } of sheets) {
    for (const rule of rules) {
      if (!selectorNamesMark(rule.selectors)) {
        continue;
      }
      for (const { property, value } of rule.declarations) {
        if (!TINT_PROPERTIES.has(property)) {
          continue;
        }
        const hex = declarationColor(property, resolveVars(value, varMap));
        if (hex) {
          return hex;
        }
      }
    }
  }
  return null;
}
