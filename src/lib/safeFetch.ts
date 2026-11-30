import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { connect as tlsConnect } from "node:tls";
import { Agent, buildConnector, fetch as undiciFetch } from "undici";

export class UnsafeUrlError extends Error {}

const OUTBOUND_USER_AGENT =
  "Mozilla/5.0 (compatible; FlodaBrandBot/1.0; +https://floda.se)";

const MAX_REDIRECTS = 5;

function isBlockedIp(ip: string): boolean {
  const bare = ip.replace(/^\[|\]$/g, "").toLowerCase();

  const v4Mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(bare);
  if (v4Mapped) {
    return isBlockedIp(v4Mapped[1]!);
  }

  if (isIP(bare) === 4) {
    const parts = bare.split(".").map(Number);
    const [a = 0, b = 0] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  if (isIP(bare) === 6) {
    if (bare === "::" || bare === "::1") return true;
    if (bare.startsWith("fc") || bare.startsWith("fd")) return true;
    if (bare.startsWith("fe80")) return true;
    return false;
  }

  return true;
}

async function assertPublicHost(hostname: string): Promise<void> {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    throw new UnsafeUrlError("Interna adresser är inte tillåtna.");
  }

  if (isIP(lower)) {
    if (isBlockedIp(lower)) {
      throw new UnsafeUrlError("Interna IP-adresser är inte tillåtna.");
    }
    return;
  }

  let records: Array<{ address: string }>;
  try {
    records = await lookup(hostname, { all: true });
  } catch {
    throw new UnsafeUrlError("Kunde inte slå upp domännamnet.");
  }

  if (records.length === 0 || records.some((r) => isBlockedIp(r.address))) {
    throw new UnsafeUrlError("Domänen pekar mot en otillåten adress.");
  }
}

const defaultConnector = buildConnector({ rejectUnauthorized: true });

const agent = new Agent({
  connect(opts, cb) {
    const host = opts.hostname;
    assertPublicHost(host)
      .then(() => {
        if (opts.protocol === "https:") {
          const socket = tlsConnect({
            host,
            port: Number(opts.port) || 443,
            servername: isIP(host) ? undefined : host,
            ALPNProtocols: ["http/1.1"],
          });
          socket.once("secureConnect", () => cb(null, socket));
          socket.once("error", (err) => cb(err, null));
        } else {
          defaultConnector(opts, cb);
        }
      })
      .catch((err) => cb(err as Error, null));
  },
});

export interface SafeFetchInit {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

export async function safeFetch(
  rawUrl: string,
  init: SafeFetchInit = {},
): Promise<Response> {
  let current = new URL(rawUrl);
  if (current.protocol !== "http:" && current.protocol !== "https:") {
    throw new UnsafeUrlError("Endast http- och https-adresser stöds.");
  }

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current.hostname);

    const res = await undiciFetch(current.href, {
      dispatcher: agent,
      redirect: "manual",
      signal: init.signal,
      headers: {
        "User-Agent": OUTBOUND_USER_AGENT,
        "Accept-Language": "sv-SE,sv;q=0.9,en;q=0.8",
        ...init.headers,
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) {
        return res as unknown as Response;
      }
      current = new URL(location, current.href);
      if (current.protocol !== "http:" && current.protocol !== "https:") {
        throw new UnsafeUrlError("Omdirigering till ogiltigt protokoll.");
      }
      continue;
    }

    Object.defineProperty(res, "url", { value: current.href });
    return res as unknown as Response;
  }

  throw new UnsafeUrlError("För många omdirigeringar.");
}
