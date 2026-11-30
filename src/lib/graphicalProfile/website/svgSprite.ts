import "server-only";

export type SpriteRef = {
  spriteUrl: string | null;
  symbolId: string;
  viewBox: string | null;
};

const USE_HREF = /<use\b[^>]*?\s(?:xlink:)?href\s*=\s*["']([^"']+)["']/i;
const VIEW_BOX = /\bviewBox\s*=\s*["']([^"']+)["']/i;
const DRAWABLE =
  /<(?:path|rect|circle|ellipse|line|polyline|polygon|text|image|foreignobject)\b/i;

export function hasDrawableContent(markup: string): boolean {
  return DRAWABLE.test(markup);
}

export function parseSpriteRef(
  markup: string,
  baseUrl: string,
): SpriteRef | null {
  const href = USE_HREF.exec(markup)?.[1];
  if (!href) {
    return null;
  }
  const hash = href.indexOf("#");
  if (hash < 0) {
    return null;
  }
  const symbolId = href.slice(hash + 1).trim();
  if (!symbolId) {
    return null;
  }

  const viewBox = VIEW_BOX.exec(markup)?.[1] ?? null;
  const path = href.slice(0, hash);
  if (!path) {
    return { spriteUrl: null, symbolId, viewBox };
  }
  try {
    return { spriteUrl: new URL(path, baseUrl).href, symbolId, viewBox };
  } catch {
    return null;
  }
}

export function baseFormIds(symbolId: string): string[] {
  const ids: string[] = [];
  for (let i = symbolId.length - 1; i > 0; i--) {
    if (/[-_]/.test(symbolId[i]!)) {
      ids.push(symbolId.slice(0, i));
    }
  }
  return ids;
}

export function extractSymbol(
  sprite: string,
  symbolId: string,
  fallbackViewBox: string | null,
): string | null {
  const escaped = symbolId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(
    `<symbol\\b[^>]*\\bid\\s*=\\s*["']${escaped}["'][^>]*>([\\s\\S]*?)</symbol>`,
    "i",
  ).exec(sprite);
  if (!match) {
    return null;
  }

  const inner = match[1] ?? "";
  if (!hasDrawableContent(inner)) {
    return null;
  }
  const openTag = match[0].slice(0, match[0].indexOf(">") + 1);
  const viewBox = VIEW_BOX.exec(openTag)?.[1] ?? fallbackViewBox;

  return `<svg xmlns="http://www.w3.org/2000/svg"${viewBox ? ` viewBox="${viewBox}"` : ""}>${inner}</svg>`;
}
