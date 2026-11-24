import "server-only";
import crypto from "crypto";
import { AppError } from "@/utils/error";

const VERSION = "v1";

function encryptionKey() {
  const secret = process.env.AI_KEY_ENCRYPTION_SECRET;
  if (!secret) {
    throw new AppError(
      503,
      "ENCRYPTION_NOT_CONFIGURED",
      "AI_KEY_ENCRYPTION_SECRET saknas i servermiljön",
    );
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data]
    .map((p) => (typeof p === "string" ? p : p.toString("base64")))
    .join(":");
}

export function decryptSecret(stored: string | null | undefined): string | null {
  if (!stored) return null;
  try {
    const [version, iv, tag, data] = stored.split(":");
    if (version !== VERSION) return null;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(iv, "base64"),
    );
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([
      decipher.update(Buffer.from(data, "base64")),
      decipher.final(),
    ]).toString("utf8");
  } catch (error) {
    console.error("[ai] Could not decrypt stored API key:", error);
    return null;
  }
}

export function keyHint(stored: string | null | undefined): string | null {
  const plain = decryptSecret(stored);
  return plain ? `••••${plain.slice(-4)}` : null;
}
