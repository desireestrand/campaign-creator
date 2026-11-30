import "server-only";

import { currencyForCountry, timezoneForCountry } from "../localeDefaults";
import type { SiteSignals } from "../types";

function extractGtmId(html: string): string | null {
  const fromSrc =
    /googletagmanager\.com\/gtm\.js\?[^"'\s>]*?\bid=(GTM-[A-Z0-9]{4,})/.exec(
      html,
    );
  if (fromSrc) {
    return fromSrc[1]!;
  }
  if (/["']gtm\.start["']/.test(html)) {
    return /\bGTM-[A-Z0-9]{4,}\b/.exec(html)?.[0] ?? null;
  }
  return null;
}

function extractMetaPixelId(html: string): string | null {
  const fromInit = /\bfbq\s*\(\s*['"]init['"]\s*,\s*['"](\d{15,16})['"]/.exec(
    html,
  );
  if (fromInit) {
    return fromInit[1]!;
  }
  return /facebook\.com\/tr\?[^"'\s>]*?\bid=(\d+)/.exec(html)?.[1] ?? null;
}

function htmlLangAttr(html: string): string | null {
  const tag = /<html\b[^>]*>/i.exec(html)?.[0];
  if (!tag) {
    return null;
  }
  return /\blang\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]?.trim() ?? null;
}

function ogLocale(html: string): string | null {
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (!/\bproperty\s*=\s*["']og:locale["']/i.test(tag)) {
      continue;
    }
    const content = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1]?.trim();
    if (content) {
      return content;
    }
  }
  return null;
}

function primarySubtag(locale: string | null): string | null {
  const primary = locale?.split(/[-_]/)[0] ?? "";
  return /^[a-z]{2,3}$/i.test(primary) ? primary.toLowerCase() : null;
}

function regionSubtag(locale: string | null): string | null {
  for (const part of locale?.split(/[-_]/).slice(1) ?? []) {
    if (/^[a-z]{2}$/i.test(part)) {
      return part.toUpperCase();
    }
  }
  return null;
}

const COUNTRY_BY_CCTLD: Record<string, string> = {
  at: "AT",
  au: "AU",
  be: "BE",
  bg: "BG",
  br: "BR",
  ca: "CA",
  ch: "CH",
  cz: "CZ",
  de: "DE",
  dk: "DK",
  ee: "EE",
  es: "ES",
  fi: "FI",
  fr: "FR",
  gr: "GR",
  hr: "HR",
  hu: "HU",
  ie: "IE",
  in: "IN",
  is: "IS",
  it: "IT",
  jp: "JP",
  lt: "LT",
  lu: "LU",
  lv: "LV",
  mx: "MX",
  nl: "NL",
  no: "NO",
  nz: "NZ",
  pl: "PL",
  pt: "PT",
  ro: "RO",
  se: "SE",
  si: "SI",
  sk: "SK",
  uk: "GB",
  us: "US",
  za: "ZA",
};

function countryFromTld(finalUrl: string): string | null {
  let hostname: string;
  try {
    hostname = new URL(finalUrl).hostname;
  } catch {
    return null;
  }
  const tld = hostname.split(".").at(-1)?.toLowerCase() ?? "";
  return COUNTRY_BY_CCTLD[tld] ?? null;
}

export function extractSiteSignals(
  html: string,
  finalUrl: string,
): SiteSignals {
  const lang = htmlLangAttr(html);
  const locale = ogLocale(html);

  const language = primarySubtag(lang) ?? primarySubtag(locale);
  const country =
    regionSubtag(lang) ?? regionSubtag(locale) ?? countryFromTld(finalUrl);

  return {
    gtmId: extractGtmId(html),
    metaPixelId: extractMetaPixelId(html),
    language,
    country,
    currency: country ? currencyForCountry(country) : null,
    timezone: country ? timezoneForCountry(country) : null,
  };
}
