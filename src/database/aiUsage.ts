import "server-only";
import type { AiUsageKind } from "@prisma/client";
import { prisma } from "./prisma";

export function recordAiUsage(data: {
  tenantId: string;
  kind: AiUsageKind;
  model: string;
  tokens: number;
  ownKey: boolean;
}) {
  return prisma.aiUsage.create({ data, select: { id: true } });
}

export async function getTenantAiTokenLimit(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { aiMonthlyTokenLimit: true },
  });
  return tenant?.aiMonthlyTokenLimit ?? null;
}

export async function setTenantAiTokenLimit(
  tenantId: string,
  limit: number | null,
) {
  await prisma.tenant.update({
    where: { id: tenantId },
    data: { aiMonthlyTokenLimit: limit },
    select: { id: true },
  });
}

export async function sumPlatformTokens(tenantId: string, since: Date) {
  const { _sum } = await prisma.aiUsage.aggregate({
    where: { tenantId, ownKey: false, createdAt: { gte: since } },
    _sum: { tokens: true },
  });
  return _sum.tokens ?? 0;
}

export async function getTenantAiUsageTotals(tenantId: string, since: Date) {
  const rows = await prisma.aiUsage.groupBy({
    by: ["kind", "ownKey"],
    where: { tenantId, createdAt: { gte: since } },
    _sum: { tokens: true },
  });
  return rows.map((r) => ({
    kind: r.kind,
    ownKey: r.ownKey,
    tokens: r._sum.tokens ?? 0,
  }));
}

export async function listTenantAiUsage(since: Date) {
  const [tenants, usage] = await Promise.all([
    prisma.tenant.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        aiMonthlyTokenLimit: true,
        aiConfig: { select: { apiKeyEncrypted: true } },
      },
    }),
    prisma.aiUsage.groupBy({
      by: ["tenantId"],
      where: { ownKey: false, createdAt: { gte: since } },
      _sum: { tokens: true },
    }),
  ]);

  const tokensFor = (tenantId: string) =>
    usage.find((u) => u.tenantId === tenantId)?._sum.tokens ?? 0;

  return tenants.map(({ aiConfig, aiMonthlyTokenLimit, ...t }) => ({
    ...t,
    limit: aiMonthlyTokenLimit,
    hasCustomAiKey: Boolean(aiConfig?.apiKeyEncrypted),
    platformTokens: tokensFor(t.id),
  }));
}
