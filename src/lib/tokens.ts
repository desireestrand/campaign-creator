import "server-only";
import crypto from "crypto";

export const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

export function newToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashToken(token) };
}

export const clearedToken = {
  tokenHash: null,
  tokenType: null,
  tokenExpiresAt: null,
  tokenSentAt: null,
};
