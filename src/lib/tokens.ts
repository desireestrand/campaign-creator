import "server-only";
import crypto from "crypto";

export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Only this hash is stored; the token itself goes in the link. */
export const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

/** Fresh one-time token (invite, admin verification) plus the hash to store. */
export function newToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

/** User columns to reset once a token is used or revoked. */
export const clearedToken = {
  tokenHash: null,
  tokenType: null,
  tokenExpiresAt: null,
  tokenSentAt: null,
};
