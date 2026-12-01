import "server-only";
import { hitRateLimit } from "@/database/rateLimits";
import { AppError } from "@/utils/error";

const MINUTE = 60 * 1000;

/** Per-IP limits for the public endpoints. */
const LIMITS = {
  // Each signup scrapes a website and calls the AI.
  register: { limit: 5, windowMs: 60 * MINUTE },
  adminSetup: { limit: 5, windowMs: 15 * MINUTE },
  acceptInvite: { limit: 10, windowMs: 15 * MINUTE },
} as const;

/** Vercel sets x-forwarded-for itself, so clients can't spoof it there. */
function clientIp(req: Request) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}

/** Throws 429 once the caller's IP has used up the limit for `name`. */
export async function enforceRateLimit(
  req: Request,
  name: keyof typeof LIMITS,
) {
  const { limit, windowMs } = LIMITS[name];
  const { count, resetAt } = await hitRateLimit(
    `${name}:${clientIp(req)}`,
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
