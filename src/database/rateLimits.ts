import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function hitRateLimit(key: string, windowMs: number) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const nowUtc = Prisma.sql`(${now}::timestamptz AT TIME ZONE 'UTC')`;
  const [row] = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, (${resetAt}::timestamptz AT TIME ZONE 'UTC'))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= ${nowUtc}
        THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${nowUtc}
        THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count", "resetAt"`;

  if (Math.random() < 0.01) {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: dayAgo } } });
  }

  return row;
}

/** True while the key's current window has reached the limit, without counting a hit. */
export async function isRateLimited(key: string, limit: number) {
  const row = await prisma.rateLimit.findUnique({ where: { key } });
  return Boolean(row && row.resetAt > new Date() && row.count >= limit);
}

export function clearRateLimit(key: string) {
  return prisma.rateLimit.deleteMany({ where: { key } });
}
