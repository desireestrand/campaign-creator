import "server-only";

import { luminance, normalizeColor } from "../color";
import { LIGHT_THRESHOLD } from "../tone";
import type { LogoTone } from "../types";

const PAINT_VALUE =
  /\b(?:fill|stroke|stop-color|flood-color)\s*[:=]\s*(?:["']\s*)?([a-z]+\([^)]*\)|[^"';)>\s},]+)/gi;

const NON_PAINT = new Set([
  "none",
  "transparent",
  "currentcolor",
  "inherit",
  "initial",
  "unset",
  "context-fill",
  "context-stroke",
]);

export function svgTone(markup: string): LogoTone {
  const values: number[] = [];
  for (const [, raw] of markup.matchAll(PAINT_VALUE)) {
    const token = (raw ?? "").trim().toLowerCase();
    if (!token || NON_PAINT.has(token) || token.startsWith("url(")) {
      continue;
    }
    const hex = normalizeColor(token);
    if (hex) {
      values.push(luminance(hex));
    }
  }

  if (values.length === 0) {
    return "dark";
  }
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;

  return mean >= LIGHT_THRESHOLD ? "light" : "dark";
}

export function svgMarkupFromDataUri(url: string): string | null {
  const prefix = "data:image/svg+xml,";
  if (!url.startsWith(prefix)) {
    return null;
  }
  try {
    return decodeURIComponent(url.slice(prefix.length));
  } catch {
    return null;
  }
}
