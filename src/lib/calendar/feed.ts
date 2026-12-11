import "server-only";
import crypto from "crypto";
import { rootUrl } from "@/lib/domain";
import { AppError } from "@/utils/error";

function feedSecret() {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new AppError(503, "FEED_NOT_CONFIGURED", "NEXTAUTH_SECRET saknas");
  }
  return secret;
}

const sign = (tenantId: string, version: number) =>
  crypto
    .createHmac("sha256", feedSecret())
    .update(`calendar:${tenantId}:${version}`)
    .digest("base64url");

export function calendarFeedUrl(tenantId: string, version: number) {
  return rootUrl(`/api/calendar/${tenantId}/${sign(tenantId, version)}.ics`);
}

export function isValidFeedSignature(
  tenantId: string,
  version: number,
  signature: string,
) {
  const expected = Buffer.from(sign(tenantId, version));
  const given = Buffer.from(signature);
  return (
    expected.length === given.length && crypto.timingSafeEqual(expected, given)
  );
}
