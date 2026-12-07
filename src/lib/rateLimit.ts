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

export async function enforceRateLimit(
  req: Request,
  name: keyof typeof LIMITS,
) {
  const { limit, windowMs } = LIMITS[name];
  const { count, resetAt } = await hitRateLimit(
    `${name}:${clientIp((h) => req.headers.get(h))}`,
    windowMs,
  );
  if (count > limit) {
    const minutes = Math.max(
      1,
      Math.ceil((resetAt.getTime() - Date.now()) / MINUTE),
    );
    throw new AppError(
      429,
      "RATE_LIMITED",
      `För många försök. Försök igen om ${minutes} min.`,
    );
  }
}
