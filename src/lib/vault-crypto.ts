/**
 * Real client-side cryptographic engine using WebCrypto API
 * (PBKDF2 SHA-256 key derivation + AES-256-GCM authenticated encryption).
 */

export interface EncryptedVaultEnvelope {
  format: "cineaste-encrypted-vault";
  version: 1;
  algorithm: "AES-256-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: 120000;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  sha256: string;
  createdAt: string;
}

function bytesToB64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: 120000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptVaultBackup(
  payload: unknown,
  passphrase: string
): Promise<EncryptedVaultEnvelope> {
  if (!passphrase || passphrase.length < 6) {
    throw new Error("Passphrase must be at least 6 characters.");
  }
  const plaintext = JSON.stringify(payload);
  const sha256 = await sha256Hex(plaintext);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext)
  );

  return {
    format: "cineaste-encrypted-vault",
    version: 1,
    algorithm: "AES-256-GCM",
    kdf: "PBKDF2-SHA256",
    iterations: 120000,
    saltB64: bytesToB64(salt),
    ivB64: bytesToB64(iv),
    ciphertextB64: bytesToB64(new Uint8Array(cipherBuffer)),
    sha256,
    createdAt: new Date().toISOString(),
  };
}

export async function decryptVaultBackup(
  rawJson: string,
  passphrase: string
): Promise<{ ok: true; data: any; verifiedChecksum: boolean } | { ok: false; error: string }> {
  try {
    const parsed = JSON.parse(rawJson) as Partial<EncryptedVaultEnvelope>;
    if (
      parsed.format !== "cineaste-encrypted-vault" ||
      !parsed.saltB64 ||
      !parsed.ivB64 ||
      !parsed.ciphertextB64
    ) {
      return { ok: false, error: "File is not a valid Cineaste encrypted vault backup." };
    }
    const salt = b64ToBytes(parsed.saltB64);
    const iv = b64ToBytes(parsed.ivB64);
    const ciphertext = b64ToBytes(parsed.ciphertextB64);
    const key = await deriveAesKey(passphrase, salt);
    const plainBuf = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const plainText = new TextDecoder().decode(plainBuf);
    const digest = await sha256Hex(plainText);
    const data = JSON.parse(plainText);
    return {
      ok: true,
      data,
      verifiedChecksum: Boolean(parsed.sha256 && parsed.sha256 === digest),
    };
  } catch {
    return {
      ok: false,
      error: "Decryption failed — incorrect passphrase or corrupted vault file.",
    };
  }
}
