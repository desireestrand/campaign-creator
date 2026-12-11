import "server-only";
import {
  getTenantAiTokenLimit,
  getTenantAiUsageTotals,
  sumPlatformTokens,
} from "@/database/aiUsage";
import { getTenantAiSettings } from "@/database/tenants";
import { AppError } from "@/utils/error";
import { formatDayMonth } from "@/utils/format";
import type { AiUsageView } from "@/validators/aiValidator";
import { resolveAiConfig, type AiConfig } from "./config";

const TIME_ZONE = "Europe/Stockholm";

const zonedParts = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

function zonedFields(date: Date) {
  const parts = zonedParts.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get("year"),
    month: get("month"),
    asUtc: Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
      get("second"),
    ),
  };
}

function startOfZonedMonth(year: number, month: number) {
  const utcMidnight = Date.UTC(year, month - 1, 1);
  const offsetMs = zonedFields(new Date(utcMidnight)).asUtc - utcMidnight;
  return new Date(utcMidnight - offsetMs);
}

export function currentUsagePeriod(now = new Date()) {
  const { year, month } = zonedFields(now);
  return {
    start: startOfZonedMonth(year, month),
    end: startOfZonedMonth(
      month === 12 ? year + 1 : year,
      month === 12 ? 1 : month + 1,
    ),
  };
}

export async function resolveAiConfigWithinQuota(
  tenantId: string,
): Promise<AiConfig> {
  const [config, limit] = await Promise.all([
    resolveAiConfig(tenantId),
    getTenantAiTokenLimit(tenantId),
  ]);
  if (limit === null || config.keySource === "workspace") return config;

  const { start, end } = currentUsagePeriod();
  if ((await sumPlatformTokens(tenantId, start)) >= limit) {
    throw new AppError(
      429,
      "AI_QUOTA_EXCEEDED",
      `Månadens AI-gräns är nådd. Den nollställs ${formatDayMonth(end)}.`,
    );
  }
  return config;
}

export async function getAiUsageView(tenantId: string): Promise<AiUsageView> {
  const { start, end } = currentUsagePeriod();
  const [totals, limit, settings] = await Promise.all([
    getTenantAiUsageTotals(tenantId, start),
    getTenantAiTokenLimit(tenantId),
    getTenantAiSettings(tenantId),
  ]);

  const sum = (match: (t: (typeof totals)[number]) => boolean) =>
    totals.filter(match).reduce((acc, t) => acc + t.tokens, 0);

  return {
    periodStart: start.toISOString(),
    periodEnd: end.toISOString(),
    limit,
    hasCustomAiKey: Boolean(settings?.aiApiKeyEncrypted),
    platformTokens: sum((t) => !t.ownKey),
    ownKeyTokens: sum((t) => t.ownKey),
    textTokens: sum((t) => t.kind === "TEXT"),
    imageTokens: sum((t) => t.kind === "IMAGE"),
  };
}
