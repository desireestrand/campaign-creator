import "server-only";

import { Window } from "happy-dom";

import { normalizeColor } from "../color";
import type { LogoKind, LogoTone, ProfileLogo } from "../types";
import { LOGO_HINT, THIRD_PARTY_MARK } from "./logoHints";
import type { SpriteRef } from "./svgSprite";
import { hasDrawableContent, parseSpriteRef } from "./svgSprite";
import { svgTone } from "./svgTone";

export type PendingSpriteLogo = {
  kind: "sprite-ref";
  ref: SpriteRef;
  tint: string | null;
};

export type LogoCandidate = ProfileLogo | PendingSpriteLogo;

export function isResolvedLogo(
  candidate: LogoCandidate,
): candidate is ProfileLogo {
  return candidate.kind !== "sprite-ref";
}

export function isPendingSprite(
  candidate: LogoCandidate,
): candidate is PendingSpriteLogo {
  return candidate.kind === "sprite-ref";
}

export type HtmlSignals = {
  themeColor: string | null;
  logos: LogoCandidate[];
  usedSelectorTokens: Set<string>;
};

export const MAX_LOGOS = 8;
const MAX_SVG_LOGOS = 3;
const MAX_SVG_BYTES = 32_000;

const LOGO_ATTRS = [
  "class",
  "id",
  "aria-label",
  "data-testid",
  "alt",
  "title",
] as const;
const MAX_LOGO_GALLERY_SIZE = 3;

function absolute(href: string | null, baseUrl: string): string | null {
  if (!href) {
    return null;
  }
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return null;
  }
}

type Attributed = { getAttribute: (name: string) => string | null };
type Walkable = Attributed & { parentElement: Walkable | null };

function relHasToken(el: Attributed, token: string): boolean {
  return (el.getAttribute("rel") ?? "")
    .toLowerCase()
    .split(/\s+/)
    .includes(token);
}

const LOGO_FILENAME_TOKEN =
  /^(?:logos?|logotypes?|logotypa?|brand(?:mark)?|wordmark)$/;
const MAX_LOGO_FILENAME_TOKENS = 4;

function srcLooksLikeLogo(src: string | null): boolean {
  if (!src) {
    return false;
  }
  const filename = (src.split(/[?#]/)[0] ?? "").split("/").pop() ?? "";
  const tokens = filename
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .split(/[-_.]+/)
    .filter(Boolean);
  const index = tokens.findIndex((token) => LOGO_FILENAME_TOKEN.test(token));

  return index >= 0 && index <= 1 && tokens.length <= MAX_LOGO_FILENAME_TOKENS;
}

function galleryKey(el: Walkable, maxDepth = 3): string {
  for (
    let cur: Walkable | null = el, depth = 0;
    cur && depth <= maxDepth;
    cur = cur.parentElement, depth++
  ) {
    const className = cur.getAttribute("class")?.trim().toLowerCase();
    if (className) {
      return className;
    }
  }
  return "(unclassed)";
}

function logoContextKey(el: Walkable | null, maxDepth = 3): string | null {
  for (
    let cur = el, depth = 0;
    cur && depth <= maxDepth;
    cur = cur.parentElement, depth++
  ) {
    const src = cur.getAttribute("src");
    const described = LOGO_ATTRS.map((attr) => cur!.getAttribute(attr))
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (
      THIRD_PARTY_MARK.test(described) ||
      THIRD_PARTY_MARK.test((src ?? "").toLowerCase())
    ) {
      return null;
    }
    if (LOGO_HINT.test(described) || srcLooksLikeLogo(src)) {
      return galleryKey(cur);
    }
  }
  return null;
}

function excludeLogoGalleries<T>(items: Array<{ item: T; key: string }>): T[] {
  const counts = new Map<string, number>();
  for (const { key } of items) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return items
    .filter(({ key }) => (counts.get(key) ?? 0) <= MAX_LOGO_GALLERY_SIZE)
    .map(({ item }) => item);
}

function ensureSvgNamespace(markup: string): string {
  if (/\sxmlns\s*=/i.test(markup)) {
    return markup;
  }
  return markup.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
}

export function svgHasOwnColor(markup: string): boolean {
  return (
    /fill\s*=\s*["'](?!\s*(?:none|currentcolor)\s*["'])/i.test(markup) ||
    /stroke\s*=\s*["'](?!\s*(?:none|currentcolor)\s*["'])/i.test(markup) ||
    /style\s*=\s*["'][^"']*(?:fill|stroke|color)\s*:/i.test(markup) ||
    /<style[\s>]/i.test(markup) ||
    /<(?:linear|radial)gradient|<image[\s>]/i.test(markup) ||
    /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i.test(markup)
  );
}

function tintSvg(markup: string, color: string): string {
  return markup.replace(/^<svg\b[^>]*/i, (openTag) => {
    const stripped = openTag.replace(
      /\s(?:fill|color)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      "",
    );
    return `${stripped} fill="${color}" color="${color}"`;
  });
}

export function svgLogoDataUri(markup: string, tint: string | null): string {
  const prepared =
    !svgHasOwnColor(markup) && tint ? tintSvg(markup, tint) : markup;
  return `data:image/svg+xml,${encodeURIComponent(ensureSvgNamespace(prepared))}`;
}

function inlineSvgLogos(
  svgs: Array<Walkable & { outerHTML?: string }>,
  brandColor: string | null,
  baseUrl: string,
): LogoCandidate[] {
  const candidates: Array<{ item: LogoCandidate; key: string }> = [];
  for (const svg of svgs) {
    const key = logoContextKey(svg);
    if (!key) {
      continue;
    }
    const markup = (svg.outerHTML ?? "").trim();
    if (
      !markup.toLowerCase().startsWith("<svg") ||
      markup.length > MAX_SVG_BYTES
    ) {
      continue;
    }
    if (hasDrawableContent(markup)) {
      const painted =
        brandColor && !svgHasOwnColor(markup)
          ? tintSvg(markup, brandColor)
          : markup;
      candidates.push({
        item: {
          url: svgLogoDataUri(markup, brandColor),
          kind: "svg-inline",
          tone: svgTone(painted),
        },
        key,
      });
      continue;
    }
    const ref = parseSpriteRef(markup, baseUrl);
    if (ref && !THIRD_PARTY_MARK.test(ref.symbolId.toLowerCase())) {
      candidates.push({
        item: { kind: "sprite-ref", ref, tint: brandColor },
        key,
      });
    }
  }

  return excludeLogoGalleries(candidates).slice(0, MAX_SVG_LOGOS);
}

function collectUsedSelectorTokens(document: {
  querySelectorAll: (selector: string) => ArrayLike<Attributed>;
}): Set<string> {
  const tokens = new Set<string>();
  for (const el of Array.from(document.querySelectorAll("[class]"))) {
    for (const cls of (el.getAttribute("class") ?? "")
      .split(/\s+/)
      .filter(Boolean)) {
      tokens.add(`.${cls.toLowerCase()}`);
    }
  }
  for (const el of Array.from(document.querySelectorAll("[id]"))) {
    const id = el.getAttribute("id")?.trim();
    if (id) {
      tokens.add(`#${id.toLowerCase()}`);
    }
  }
  return tokens;
}

export function extractHtmlSignals(html: string, baseUrl: string): HtmlSignals {
  const window = new Window({
    url: baseUrl,
    settings: { disableJavaScriptEvaluation: true },
  });
  try {
    const { document } = window;
    document.write(html);

    const themeColor =
      document
        .querySelector('meta[name="theme-color"]')
        ?.getAttribute("content")
        ?.trim() ?? null;

    const links = Array.from(document.querySelectorAll("link"));

    const maskIcon = links.find((l) => relHasToken(l, "mask-icon"));
    const brandColor =
      normalizeColor(maskIcon?.getAttribute("color") ?? "") ??
      normalizeColor(themeColor ?? "");

    const candidates: Array<
      | { url: string | null; kind: LogoKind; tone?: LogoTone }
      | PendingSpriteLogo
    > = [];

    candidates.push(
      ...inlineSvgLogos(
        Array.from(document.querySelectorAll("svg")) as Array<
          Walkable & { outerHTML?: string }
        >,
        brandColor,
        baseUrl,
      ),
    );

    const imgHints: Array<{ item: string | null; key: string }> = [];
    for (const img of Array.from(document.querySelectorAll("img"))) {
      const key = logoContextKey(img as unknown as Walkable);
      if (key) {
        imgHints.push({
          item: absolute(img.getAttribute("src"), baseUrl),
          key,
        });
      }
    }
    for (const url of excludeLogoGalleries(imgHints)) {
      candidates.push({ url, kind: "img" });
    }

    candidates.push({
      url: absolute(
        document
          .querySelector('meta[property="og:image"], meta[name="og:image"]')
          ?.getAttribute("content") ?? null,
        baseUrl,
      ),
      kind: "og-image",
    });

    const appleTouchIcon = links.find((l) =>
      relHasToken(l, "apple-touch-icon"),
    );
    const icon = links.find((l) => relHasToken(l, "icon"));

    candidates.push({
      url: absolute(appleTouchIcon?.getAttribute("href") ?? null, baseUrl),
      kind: "apple-touch-icon",
    });
    candidates.push({
      url: absolute(icon?.getAttribute("href") ?? null, baseUrl),
      kind: "icon",
    });

    const seen = new Set<string>();
    const logos: LogoCandidate[] = [];
    for (const candidate of candidates) {
      if (candidate.kind === "sprite-ref") {
        logos.push(candidate);
      } else if (candidate.url && !seen.has(candidate.url)) {
        seen.add(candidate.url);
        logos.push({
          url: candidate.url,
          kind: candidate.kind,
          tone: candidate.tone ?? "unknown",
        });
      }
    }

    return {
      themeColor,
      logos: logos.slice(0, MAX_LOGOS),
      usedSelectorTokens: collectUsedSelectorTokens(document),
    };
  } finally {
    window.close();
  }
}
