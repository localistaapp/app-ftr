import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";

import { env } from "./env.server";

/*
 * Encryption for secrets stored in the database (LinkedIn tokens), random
 * tokens, hashing and the cookie-signing secret. Everything derives from
 * FORTE_TOKEN_KEY (32 random bytes, base64).
 */

let cachedKey: Buffer | undefined;
function masterKey(): Buffer {
  if (!cachedKey) {
    const key = Buffer.from(env.tokenKey, "base64");
    if (key.length !== 32) {
      throw new Error("FORTE_TOKEN_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)");
    }
    cachedKey = key;
  }
  return cachedKey;
}

/** A separate key per purpose, so the encryption key is never used for anything else. */
function derivedKey(purpose: string): Buffer {
  return Buffer.from(hkdfSync("sha256", masterKey(), Buffer.alloc(0), `forte:${purpose}`, 32));
}

/** AES-256-GCM. Stored as iv (12 bytes) + auth tag (16 bytes) + ciphertext. */
export function encryptSecret(plaintext: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derivedKey("token-encryption"), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]);
}

export function decryptSecret(stored: Buffer): string {
  const decipher = createDecipheriv("aes-256-gcm", derivedKey("token-encryption"), stored.subarray(0, 12));
  decipher.setAuthTag(stored.subarray(12, 28));
  return Buffer.concat([decipher.update(stored.subarray(28)), decipher.final()]).toString("utf8");
}

/** Version of the key used by encryptSecret; stored as ft_identities.token_key_version. */
export const tokenKeyVersion = 1;

/** A random, URL-safe token (32 bytes = 256 bits by default). */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/** Secret for signing cookies with React Router's createCookie. */
export function cookieSecret(): string {
  return derivedKey("cookie-signing").toString("base64");
}
