import "server-only";

import { normalizeColor } from "../color";
import type { CssStyleRule } from "./cssRules";

const HSL_TRIPLE = /^-?[\d.]+\s*,\s*[\d.]+%\s*,\s*[\d.]+%$/;
const RGB_TRIPLE = /^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/;

const MAX_VAR_DEPTH = 8;
const VAR_REF = /var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g;

const ROOT_SCOPE =
  /(?:^|,)\s*(?::root\b|html\b|\*\s*$|:where\(\s*:root\b|:host\b)/;

function isRootScope(selectors: string[]): boolean {
  return selectors.some((selector) =>
    ROOT_SCOPE.test(selector.trim().toLowerCase()),
  );
}

export function buildVarMap(rules: CssStyleRule[]): Map<string, string> {
  const varMap = new Map<string, string>();
  const rootScoped = new Set<string>();
  for (const rule of rules) {
    const root = isRootScope(rule.selectors);
    for (const { property, value } of rule.declarations) {
      if (!property.startsWith("--")) {
        continue;
      }
      if (rootScoped.has(property) && !root) {
        continue;
      }
      varMap.set(property, value.trim());
      if (root) {
        rootScoped.add(property);
      }
    }
  }
  return varMap;
}

export function resolveVars(
  value: string,
  varMap: Map<string, string>,
): string {
  if (!value.includes("var(")) {
    return value;
  }
  let resolved = value;
  for (
    let depth = 0;
    depth < MAX_VAR_DEPTH && resolved.includes("var(");
    depth++
  ) {
    resolved = resolved.replace(
      VAR_REF,
      (_, name, fallback) =>
        varMap.get(name.toLowerCase()) ?? fallback?.trim() ?? "",
    );
  }
  return resolved;
}

export function firstColor(value: string): string | null {
  const tokens =
    value.match(
      /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|okl(?:ch|ab)\([^)]*\)|[a-z][a-z-]*/gi,
    ) ?? [];
  for (const token of tokens) {
    const hex = normalizeColor(token);
    if (hex) {
      return hex;
    }
  }
  return null;
}

export function declarationColor(
  property: string,
  value: string,
): string | null {
  if (property.startsWith("--")) {
    const trimmed = value.trim();
    if (/hsl/.test(property) && HSL_TRIPLE.test(trimmed)) {
      return normalizeColor(`hsl(${trimmed})`);
    }
    if (/rgb/.test(property) && RGB_TRIPLE.test(trimmed)) {
      return normalizeColor(`rgb(${trimmed})`);
    }
  }
  return firstColor(value);
}
