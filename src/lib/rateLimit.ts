import "server-only";
import {
  clearRateLimit,
  hitRateLimit,
  isRateLimited,
} from "@/database/rateLimits";
import { AppError } from "@/utils/error";

const MINUTE = 60 * 1000;

const LIMITS = {
  register: { limit: 5, windowMs: 60 * MINUTE },
  adminSetup: { limit: 5, windowMs: 15 * MINUTE },
  acceptInvite: { limit: 10, windowMs: 15 * MINUTE },
} as const;

/** Failed logins only: per account against password guessing, per IP against trying many accounts. */
const LOGIN_LIMITS = {
  email: { limit: 10, windowMs: 15 * MINUTE },
  ip: { limit: 30, windowMs: 15 * MINUTE },
} as const;

type HeaderGetter = (name: string) => string | null | undefined;

export function clientIp(header: HeaderGetter) {
  return (
    header("x-forwarded-for")?.split(",")[0]?.trim() ||
    header("x-real-ip") ||
    "unknown"
  );
}

const loginKeys = (ip: string, email: string) => ({
  email: `login:email:${email}`,
  ip: `login:ip:${ip}`,
});

export async function isLoginBlocked(ip: string, email: string) {
  const keys = loginKeys(ip, email);
  const [byEmail, byIp] = await Promise.all([
    isRateLimited(keys.email, LOGIN_LIMITS.email.limit),
    isRateLimited(keys.ip, LOGIN_LIMITS.ip.limit),
  ]);
  return byEmail || byIp;
}

export async function recordFailedLogin(ip: string, email: string) {
  const keys = loginKeys(ip, email);
  await Promise.all([
    hitRateLimit(keys.email, LOGIN_LIMITS.email.windowMs),
    hitRateLimit(keys.ip, LOGIN_LIMITS.ip.windowMs),
  ]);
}

export async function clearFailedLogins(email: string) {
  await clearRateLimit(loginKeys("", email).email);
}

/** AI calls per workspace, so open signup can't run up the shared Gemini bill. */
const AI_LIMITS = {
  generateCampaign: { limit: 20, windowMs: 60 * MINUTE },
  generateImage: { limit: 40, windowMs: 60 * MINUTE },
  rewritePost: { limit: 100, windowMs: 60 * MINUTE },
} as const;

export async function enforceAiLimit(
  tenantId: string,
  name: keyof typeof AI_LIMITS,
) {
  const { limit, windowMs } = AI_LIMITS[name];
  const { count, resetAt } = await hitRateLimit(`ai:${name}:${tenantId}`, windowMs);
  if (count > limit) throw rateLimited(resetAt);
}

function rateLimited(resetAt: Date) {
  const minutes = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / MINUTE));
  return new AppError(
    429,
    "RATE_LIMITED",
    `För många försök. Försök igen om ${minutes} min.`,
  );
}

const LOCK_TTL_MS = 10 * MINUTE;

/**
 * Runs fn unless another call holds the same lock, using the rate-limit table as an
 * atomic counter. The lock expires on its own if the process dies mid-way.
 */
export async function withLock<T>(
  key: string,
  busyMessage: string,
  fn: () => Promise<T>,
): Promise<T> {
  const lockKey = `lock:${key}`;
  const { count } = await hitRateLimit(lockKey, LOCK_TTL_MS);
  if (count > 1) throw new AppError(409, "IN_PROGRESS", busyMessage);
  try {
    return await fn();
  } finally {
    await clearRateLimit(lockKey);
  }
}

export async function enforceRateLimit(
  req: Request,
  name: keyof typeof LIMITS,
) {
  const { limit, windowMs } = LIMITS[name];
  const { count, resetAt } = await hitRateLimit(
    `${name}:${clientIp((h) => req.headers.get(h))}`,
    windowMs,
  );
  if (count > limit) throw rateLimited(resetAt);
}
