import "server-only";

import { Window } from "happy-dom";
import type { BrandExtraction, PageTextContext, ProfileLogo } from "../types";
import type { CssStyleSheet } from "./cssLogos";
import { extractCssLogos, extractCssLogoTint } from "./cssLogos";
import type { ParsedCss } from "./cssRules";
import { parseCss } from "./cssRules";
import { rankColors } from "./extractColors";
import { extractFonts } from "./extractFonts";
import type { StyleSheetSource } from "./fetchSite";
import {
  fetchBinaryAssets,
  fetchSiteAssets,
  fetchTextAssets,
} from "./fetchSite";
import type { LogoCandidate } from "./htmlSignals";
import {
  extractHtmlSignals,
  MAX_LOGOS,
  svgHasOwnColor,
  svgLogoDataUri,
} from "./htmlSignals";
import { pngTone } from "./pngTone";
import { extractSiteSignals } from "./siteSignals";
import { baseFormIds, extractSymbol } from "./svgSprite";
import { svgMarkupFromDataUri, svgTone } from "./svgTone";

export { SiteFetchError } from "./fetchSite";

const MAX_BASE_FORM_LOGOS = 2;
const FALLBACK_LOGO_KINDS = new Set<ProfileLogo["kind"]>([
  "og-image",
  "apple-touch-icon",
  "icon",
]);

function parseSheets(sheets: StyleSheetSource[]): {
  parsed: ParsedCss;
  cssSheets: CssStyleSheet[];
} {
  const cssSheets: CssStyleSheet[] = [];
  const styleRules = [];
  const fontFaces = [];
  let parsedAny = false;

  for (const sheet of sheets) {
    const result = parseCss(sheet.text);
    if (!result.parseFailed) {
      parsedAny = true;
    }
    cssSheets.push({ rules: result.styleRules, href: sheet.href });
    styleRules.push(...result.styleRules);
    fontFaces.push(...result.fontFaces);
  }

  return {
    parsed: {
      styleRules,
      fontFaces,
      parseFailed: sheets.length > 0 && !parsedAny,
    },
    cssSheets,
  };
}

async function resolveSpriteLogos(
  candidates: LogoCandidate[],
  options: { signal?: AbortSignal },
  fallbackTint: string | null,
): Promise<ProfileLogo[]> {
  const spriteUrls = candidates
    .map((c) => (c.kind === "sprite-ref" ? c.ref.spriteUrl : null))
    .filter((url): url is string => url != null);
  const sheets =
    spriteUrls.length > 0
      ? await fetchTextAssets(spriteUrls, options)
      : new Map();

  const toLogo = (symbol: string, tint: string | null): ProfileLogo => {
    const url = svgLogoDataUri(symbol, tint);
    return {
      url,
      kind: "svg-inline",
      tone: svgTone(svgMarkupFromDataUri(url) ?? symbol),
    };
  };

  const logos: ProfileLogo[] = [];
  for (const candidate of candidates) {
    if (candidate.kind !== "sprite-ref") {
      logos.push(candidate);
      continue;
    }
    const { ref } = candidate;
    const tint = candidate.tint ?? fallbackTint;
    const sheet = ref.spriteUrl ? sheets.get(ref.spriteUrl) : undefined;
    if (!sheet) continue;

    const symbol = extractSymbol(sheet, ref.symbolId, ref.viewBox);
    if (!symbol) continue;

    logos.push(toLogo(symbol, tint));

    for (const id of baseFormIds(ref.symbolId).slice(0, MAX_BASE_FORM_LOGOS)) {
      const baseForm = extractSymbol(sheet, id, null);
      if (baseForm) {
        logos.push(toLogo(baseForm, tint));
      }
    }
  }
  return logos;
}

function retintUncolouredLogos(
  logos: ProfileLogo[],
  tint: string | null,
): ProfileLogo[] {
  if (!tint) return logos;
  return logos.map((logo) => {
    if (logo.kind !== "svg-inline") return logo;
    const markup = svgMarkupFromDataUri(logo.url);
    if (!markup || svgHasOwnColor(markup)) return logo;
    const url = svgLogoDataUri(markup, tint);
    return { ...logo, url, tone: svgTone(svgMarkupFromDataUri(url) ?? markup) };
  });
}

function extensionOf(url: string): string {
  try {
    return (
      /\.([a-z0-9]+)$/.exec(new URL(url).pathname.toLowerCase())?.[1] ?? ""
    );
  } catch {
    return "";
  }
}

async function toneRemoteLogos(
  logos: ProfileLogo[],
  options: { signal?: AbortSignal },
): Promise<ProfileLogo[]> {
  const pending = logos.filter(
    (l) => l.tone === "unknown" && /^https?:/i.test(l.url),
  );
  const svgUrls = pending
    .filter((l) => extensionOf(l.url) === "svg")
    .map((l) => l.url);
  const pngUrls = pending
    .filter((l) => extensionOf(l.url) === "png")
    .map((l) => l.url);

  const [markups, bitmaps] = await Promise.all([
    svgUrls.length > 0
      ? fetchTextAssets(svgUrls, options)
      : new Map<string, string>(),
    pngUrls.length > 0
      ? fetchBinaryAssets(pngUrls, options)
      : new Map<string, Uint8Array>(),
  ]);

  return logos.map((logo) => {
    if (logo.tone !== "unknown") return logo;
    const markup = markups.get(logo.url);
    if (markup) {
      return { ...logo, tone: svgTone(markup) };
    }
    const bytes = bitmaps.get(logo.url);
    return bytes ? { ...logo, tone: pngTone(bytes) } : logo;
  });
}

function extractPageTextContext(
  html: string,
  baseUrl: string,
): PageTextContext {
  const window = new Window({
    url: baseUrl,
    settings: { disableJavaScriptEvaluation: true },
  });
  try {
    const { document } = window;
    document.write(html);

    const title = document.querySelector("title")?.textContent?.trim() || null;
    const metaDescription =
      document
        .querySelector(
          'meta[name="description"], meta[property="og:description"]',
        )
        ?.getAttribute("content")
        ?.trim() || null;

    const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
      .map((el) => el.textContent?.replace(/\s+/g, " ").trim() ?? "")
      .filter((t) => t.length >= 2 && t.length <= 160)
      .slice(0, 15);

    const socialDomains =
      /(?:instagram\.com|facebook\.com|threads\.(?:net|com)|linkedin\.com|tiktok\.com|youtube\.com)\//i;
    const socialLinks = [
      ...new Set(
        Array.from(document.querySelectorAll("a[href]"))
          .map((a) => a.getAttribute("href")?.trim() ?? "")
          .filter((href) => socialDomains.test(href)),
      ),
    ].slice(0, 10);

    for (const el of Array.from(
      document.querySelectorAll("script, style, noscript, svg, nav, footer"),
    )) {
      el.remove();
    }

    const bodyExcerpt = (document.body?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 4500);

    return { title, metaDescription, headings, bodyExcerpt, socialLinks };
  } finally {
    window.close();
  }
}

export async function extractFromWebsite(
  url: string,
  options: { signal?: AbortSignal } = {},
): Promise<BrandExtraction> {
  const { finalUrl, html, sheets } = await fetchSiteAssets(url, options);
  const {
    themeColor,
    logos: logoCandidates,
    usedSelectorTokens,
  } = extractHtmlSignals(html, finalUrl);
  const site = extractSiteSignals(html, finalUrl);
  const textContext = extractPageTextContext(html, finalUrl);

  const { parsed, cssSheets } = parseSheets(sheets);
  const colors = rankColors(parsed, themeColor, usedSelectorTokens);
  const fonts = extractFonts(parsed, finalUrl);

  const logoTint =
    extractCssLogoTint(cssSheets) ??
    colors.find((c) => c.role === "primary")?.hex ??
    null;

  const markupLogos = retintUncolouredLogos(
    await resolveSpriteLogos(logoCandidates, options, logoTint),
    logoTint,
  );
  const seen = new Set(markupLogos.map((l) => l.url));
  const cssLogos: ProfileLogo[] = extractCssLogos(cssSheets)
    .filter((u) => !seen.has(u))
    .map((u) => ({ url: u, kind: "css-background", tone: "unknown" }));

  const fallbackAt = markupLogos.findIndex((l) =>
    FALLBACK_LOGO_KINDS.has(l.kind),
  );
  const splitAt = fallbackAt === -1 ? markupLogos.length : fallbackAt;
  const logos = await toneRemoteLogos(
    [
      ...markupLogos.slice(0, splitAt),
      ...cssLogos,
      ...markupLogos.slice(splitAt),
    ].slice(0, MAX_LOGOS),
    options,
  );

  return {
    source: "website",
    sourceRef: finalUrl,
    colors,
    fonts,
    logos,
    site,
    textContext,
  };
}
