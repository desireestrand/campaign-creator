import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * Counts one hit for `key` in a fixed window and returns the new count.
 * A single atomic upsert, so parallel requests can't slip past the limit.
 */
export async function hitRateLimit(key: string, windowMs: number) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  // Prisma stores DateTime as UTC without a time zone; raw parameters arrive
  // with one, so convert them explicitly or the DB's local zone sneaks in.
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

  // Now and then, drop windows that ended a day ago.
  if (Math.random() < 0.01) {
    const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: dayAgo } } });
  }

  return row;
}
