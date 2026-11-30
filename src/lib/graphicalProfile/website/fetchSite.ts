import "server-only";

import { safeFetch, UnsafeUrlError } from "@/lib/safeFetch";

const FETCH_TIMEOUT_MS = 8_000;
const OVERALL_DEADLINE_MS = 15_000;
const MAX_HTML_BYTES = 2_000_000;
const MAX_STYLESHEETS = 40;
const MAX_CSS_BYTES = 3_000_000;
const MAX_TEXT_ASSET_BYTES = 512_000;
const MAX_TEXT_ASSETS = 8;
const MAX_IMAGE_ASSET_BYTES = 2_000_000;
const MAX_IMAGE_ASSETS = 8;

function anySignal(signals: Array<AbortSignal | undefined>): AbortSignal {
  const controller = new AbortController();
  const inputs = signals.filter((s): s is AbortSignal => s != null);
  const onAbort = (event: Event) => {
    controller.abort((event.target as AbortSignal).reason);
    inputs.forEach((s) => s.removeEventListener("abort", onAbort));
  };
  for (const s of inputs) {
    if (s.aborted) {
      controller.abort(s.reason);
      break;
    }
    s.addEventListener("abort", onAbort);
  }
  return controller.signal;
}

export type StyleSheetSource = {
  href: string;
  text: string;
};

export type SitePage = {
  finalUrl: string;
  html: string;
};

export type SiteAssets = SitePage & {
  sheets: StyleSheetSource[];
};

export class SiteFetchError extends Error {}
export function describeHttpFailure(
  res: Response,
  subject: "site" | "asset",
): string {
  const server = res.headers.get("server")?.toLowerCase() ?? "";
  const challenged =
    res.headers.get("cf-mitigated") !== null ||
    res.status === 429 ||
    (res.status === 403 &&
      (server.includes("cloudflare") || server.includes("akamai")));

  if (challenged) {
    return subject === "site"
      ? "This site blocks automated visits, so its design could not be read."
      : "The asset is behind bot protection.";
  }
  return subject === "site"
    ? `The site responded with ${res.status}.`
    : `The asset responded with ${res.status}.`;
}

export function assertFetchableUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SiteFetchError("Enter a full URL, e.g. https://example.com");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SiteFetchError("Only http and https URLs are supported.");
  }
  return url;
}

async function fetchText(
  url: string,
  maxBytes: number,
  deadline: AbortSignal,
): Promise<{ text: string; finalUrl: string }> {
  const signal = anySignal([deadline, AbortSignal.timeout(FETCH_TIMEOUT_MS)]);
  try {
    const res = await safeFetch(url, {
      signal,
      headers: { Accept: "text/html,text/css,*/*" },
    });
    if (!res.ok) {
      throw new SiteFetchError(describeHttpFailure(res, "site"));
    }
    const text = await res.text();
    return { text: text.slice(0, maxBytes), finalUrl: res.url || url };
  } catch (err) {
    if (err instanceof SiteFetchError) {
      throw err;
    }
    if (err instanceof UnsafeUrlError) {
      throw new SiteFetchError(err.message);
    }
    if (
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")
    ) {
      throw new SiteFetchError(
        "The site took too long to respond. Please try again.",
      );
    }
    throw new SiteFetchError(
      "Could not reach that URL. Check it and try again.",
    );
  }
}

const BUNDLE_HINT =
  /\b(?:all|main|app|global|site|common|base|bundles?|styles?)\b/;
const THEME_HINT =
  /\b(?:themes?|colou?rs?|tokens?|variables?|palettes?|schemes?|dark|light|mode)\b/;
const FONT_HINT = /font/;
const ICON_HINT = /icon|sprite/;

export function styleHrefPriority(href: string): number {
  const lower = href.toLowerCase();
  let score = 0;
  if (BUNDLE_HINT.test(lower) || THEME_HINT.test(lower)) {
    score += 3;
  }
  if (FONT_HINT.test(lower)) {
    score += 2;
  }
  if (ICON_HINT.test(lower)) {
    score -= 3;
  }
  return score;
}

function collectStyleSources(
  html: string,
  baseUrl: string,
): { hrefs: string[]; inline: string[] } {
  const hrefs: string[] = [];
  const inline: string[] = [];

  const linkRe = /<link\b[^>]*>/gi;
  for (const [tag] of html.matchAll(linkRe)) {
    if (!/rel\s*=(?:\s*["'])?[^"'>]*stylesheet/i.test(tag)) {
      continue;
    }
    const href = /href\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) {
      continue;
    }
    try {
      hrefs.push(new URL(href, baseUrl).href);
    } catch {
      // ignore unresolvable hrefs
    }
  }

  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  for (const match of html.matchAll(styleRe)) {
    inline.push(match[1] ?? "");
  }

  const ranked = hrefs
    .map((href, i) => ({ href, i }))
    .sort(
      (a, b) =>
        styleHrefPriority(b.href) - styleHrefPriority(a.href) || a.i - b.i,
    )
    .map(({ href }) => href);

  return { hrefs: ranked.slice(0, MAX_STYLESHEETS), inline };
}

export async function fetchTextAssets(
  urls: string[],
  options: { signal?: AbortSignal } = {},
): Promise<Map<string, string>> {
  const unique = [...new Set(urls)].slice(0, MAX_TEXT_ASSETS);
  const deadline = anySignal([
    options.signal,
    AbortSignal.timeout(OVERALL_DEADLINE_MS),
  ]);
  const settled = await Promise.allSettled(
    unique.map((url) => fetchText(url, MAX_TEXT_ASSET_BYTES, deadline)),
  );

  const assets = new Map<string, string>();
  settled.forEach((result, i) => {
    if (result.status === "fulfilled") {
      assets.set(unique[i]!, result.value.text);
    }
  });
  return assets;
}

async function fetchBytes(
  url: string,
  maxBytes: number,
  deadline: AbortSignal,
): Promise<Uint8Array> {
  const signal = anySignal([deadline, AbortSignal.timeout(FETCH_TIMEOUT_MS)]);
  const res = await safeFetch(url, {
    signal,
    headers: { Accept: "image/*" },
  });
  if (!res.ok) {
    throw new SiteFetchError(describeHttpFailure(res, "asset"));
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > maxBytes) {
    throw new SiteFetchError("The asset is too large.");
  }
  return bytes;
}

export async function fetchBinaryAssets(
  urls: string[],
  options: { signal?: AbortSignal } = {},
): Promise<Map<string, Uint8Array>> {
  const unique = [...new Set(urls)].slice(0, MAX_IMAGE_ASSETS);
  const deadline = anySignal([
    options.signal,
    AbortSignal.timeout(OVERALL_DEADLINE_MS),
  ]);
  const settled = await Promise.allSettled(
    unique.map((url) => fetchBytes(url, MAX_IMAGE_ASSET_BYTES, deadline)),
  );

  const assets = new Map<string, Uint8Array>();
  settled.forEach((result, i) => {
    if (result.status === "fulfilled") {
      assets.set(unique[i]!, result.value);
    }
  });
  return assets;
}

async function fetchPageWithin(
  rawUrl: string,
  deadline: AbortSignal,
): Promise<SitePage> {
  const url = assertFetchableUrl(rawUrl);
  const { text: html, finalUrl } = await fetchText(
    url.href,
    MAX_HTML_BYTES,
    deadline,
  );
  return { finalUrl, html };
}

export async function fetchSitePage(
  rawUrl: string,
  options: { signal?: AbortSignal } = {},
): Promise<SitePage> {
  const deadline = anySignal([
    options.signal,
    AbortSignal.timeout(OVERALL_DEADLINE_MS),
  ]);
  return fetchPageWithin(rawUrl, deadline);
}

export async function fetchSiteAssets(
  rawUrl: string,
  options: { signal?: AbortSignal } = {},
): Promise<SiteAssets> {
  const deadline = anySignal([
    options.signal,
    AbortSignal.timeout(OVERALL_DEADLINE_MS),
  ]);

  const { html, finalUrl } = await fetchPageWithin(rawUrl, deadline);

  const { hrefs, inline } = collectStyleSources(html, finalUrl);

  const settled = await Promise.allSettled(
    hrefs.map((href) => fetchText(href, MAX_CSS_BYTES, deadline)),
  );

  const sheets: StyleSheetSource[] = inline.map((text) => ({
    href: finalUrl,
    text,
  }));
  let cssBudget = MAX_CSS_BYTES - sheets.reduce((n, s) => n + s.text.length, 0);
  const failedSheets: Array<{ href: string; reason: string }> = [];
  settled.forEach((result, i) => {
    if (result.status === "rejected") {
      failedSheets.push({
        href: hrefs[i] ?? "(unknown)",
        reason:
          result.reason instanceof Error
            ? result.reason.message
            : String(result.reason),
      });
      return;
    }
    if (cssBudget <= 0) {
      return;
    }
    const slice = result.value.text.slice(0, cssBudget);
    sheets.push({ href: result.value.finalUrl, text: slice });
    cssBudget -= slice.length;
  });

  if (failedSheets.length > 0) {
    console.warn("[graphicalProfile] some stylesheets could not be fetched", {
      finalUrl,
      linkedStylesheets: hrefs.length,
      failedStylesheets: failedSheets.length,
      failedSheets,
    });
  }

  return { finalUrl, html, sheets };
}
