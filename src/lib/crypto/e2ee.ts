/**
 * Client-side End-to-End Encryption (E2EE) using Web Crypto API:
 * - ECDH (P-256) asymmetric keypair per user
 * - AES-GCM (256-bit) symmetric encryption derived via ECDH shared secret
 * - SHA-256 public key fingerprints & symmetric peer Safety Numbers (MITM verification)
 * - PBKDF2-SHA256 (310,000 iterations) + AES-256-GCM encrypted key backups
 * - Zero-upload client-side text Vault (PBKDF2-SHA256 + AES-256-GCM)
 *
 * Private key JWK stays in browser localStorage (never sent to server).
 * Only the public key JWK is published to profiles.e2ee_public_key.
 */

const STORAGE_KEY_PREFIX = "dbp_e2ee_keypair_";
const PBKDF2_ITERATIONS = 310_000;
const BACKUP_FORMAT_VERSION = 1;

export interface E2EEKeyPairBundle {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
  createdAt?: string;
}

export interface EncryptedKeyBackup {
  format: "device-bridge-e2ee-backup";
  version: number;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  cipher: "AES-256-GCM";
  salt: string;
  iv: string;
  ciphertext: string;
  publicKeyFingerprint: string;
  exportedAt: string;
}

export interface EncryptedVaultPayload {
  format: "device-bridge-vault";
  version: number;
  kdf: "PBKDF2-SHA256";
  iterations: number;
  cipher: "AES-256-GCM";
  salt: string;
  iv: string;
  ciphertext: string;
}

function getSubtleCrypto(): SubtleCrypto {
  if (typeof globalThis === "undefined" || !globalThis.crypto?.subtle) {
    throw new Error("Web Crypto API is unavailable in this environment.");
  }
  return globalThis.crypto.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (typeof globalThis === "undefined" || !globalThis.crypto?.getRandomValues) {
    throw new Error("Secure random generator is unavailable in this environment.");
  }
  const bytes = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function canonicalPublicKeyString(jwk: JsonWebKey): string {
  return JSON.stringify({
    crv: jwk.crv ?? "",
    kty: jwk.kty ?? "",
    x: jwk.x ?? "",
    y: jwk.y ?? "",
  });
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.crypto?.subtle) &&
    Boolean(window.crypto?.getRandomValues)
  );
}

export function isValidEcdhPublicKeyJwk(value: unknown): value is JsonWebKey {
  if (!value || typeof value !== "object") return false;
  const jwk = value as JsonWebKey;
  return (
    jwk.kty === "EC" &&
    jwk.crv === "P-256" &&
    typeof jwk.x === "string" &&
    jwk.x.length > 20 &&
    typeof jwk.y === "string" &&
    jwk.y.length > 20 &&
    !jwk.d
  );
}

export function isValidEcdhPrivateKeyJwk(value: unknown): value is JsonWebKey {
  if (!value || typeof value !== "object") return false;
  const jwk = value as JsonWebKey;
  return (
    jwk.kty === "EC" &&
    jwk.crv === "P-256" &&
    typeof jwk.x === "string" &&
    typeof jwk.y === "string" &&
    typeof jwk.d === "string" &&
    jwk.d.length > 20
  );
}

export async function generateE2EEKeyPair(): Promise<E2EEKeyPairBundle> {
  const subtle = getSubtleCrypto();
  const keyPair = await subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"]
  );
  const publicKeyJwk = await subtle.exportKey("jwk", keyPair.publicKey);
  const privateKeyJwk = await subtle.exportKey("jwk", keyPair.privateKey);
  return {
    publicKeyJwk,
    privateKeyJwk,
    createdAt: new Date().toISOString(),
  };
}

export async function getOrCreateUserKeyPair(
  userId: string
): Promise<E2EEKeyPairBundle> {
  if (!isWebCryptoAvailable()) {
    throw new Error("Web Crypto API is unavailable in this browser environment.");
  }

  const storageKey = `${STORAGE_KEY_PREFIX}${userId}`;
  const existing = window.localStorage.getItem(storageKey);
  if (existing) {
    try {
      const parsed = JSON.parse(existing) as E2EEKeyPairBundle;
      if (
        isValidEcdhPublicKeyJwk(parsed.publicKeyJwk) &&
        isValidEcdhPrivateKeyJwk(parsed.privateKeyJwk)
      ) {
        return parsed;
      }
      window.localStorage.removeItem(storageKey);
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  }

  const bundle = await generateE2EEKeyPair();
  window.localStorage.setItem(storageKey, JSON.stringify(bundle));
  return bundle;
}

export async function rotateUserKeyPair(
  userId: string
): Promise<E2EEKeyPairBundle> {
  if (!isWebCryptoAvailable()) {
    throw new Error("Web Crypto API is unavailable in this browser environment.");
  }
  const bundle = await generateE2EEKeyPair();
  window.localStorage.setItem(
    `${STORAGE_KEY_PREFIX}${userId}`,
    JSON.stringify(bundle)
  );
  return bundle;
}

export function clearLocalUserKeys(userId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(`${STORAGE_KEY_PREFIX}${userId}`);
}

export function saveUserKeyPair(userId: string, bundle: E2EEKeyPairBundle): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    `${STORAGE_KEY_PREFIX}${userId}`,
    JSON.stringify(bundle)
  );
}

/**
 * SHA-256 fingerprint of an ECDH P-256 public key (first 16 bytes grouped for readability).
 */
export async function computePublicKeyFingerprint(
  publicKeyJwk: JsonWebKey
): Promise<string> {
  const subtle = getSubtleCrypto();
  const data = new TextEncoder().encode(canonicalPublicKeyString(publicKeyJwk));
  const digest = await subtle.digest("SHA-256", data);
  const hex = bufferToHex(digest).toUpperCase().slice(0, 32);
  return hex.match(/.{1,4}/g)?.join("-") ?? hex;
}

/**
 * Symmetric Safety Number identical for both peers (prevents MITM key substitution).
 * Both users can compare this 60-digit code in person or over phone.
 */
export async function computeSafetyNumber(
  myPublicKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<string> {
  const subtle = getSubtleCrypto();
  const sorted = [
    canonicalPublicKeyString(myPublicKeyJwk),
    canonicalPublicKeyString(peerPublicKeyJwk),
  ].sort();
  const digest = await subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`dbp-safety-v1:${sorted[0]}|${sorted[1]}`)
  );
  const bytes = new Uint8Array(digest);
  const groups: string[] = [];
  for (let i = 0; i < 24; i += 2) {
    const num = ((bytes[i] << 8) | bytes[i + 1]) % 100000;
    groups.push(String(num).padStart(5, "0"));
  }
  return groups.join(" ");
}

async function deriveSharedAesKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const myPrivateKey = await subtle.importKey(
    "jwk",
    myPrivateKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveKey"]
  );

  const peerPublicKey = await subtle.importKey(
    "jwk",
    peerPublicKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  return subtle.deriveKey(
    { name: "ECDH", public: peerPublicKey },
    myPrivateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function derivePassphraseAesKey(
  passphrase: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const baseKey = await subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptHandoverMessage(
  plaintext: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey,
  additionalData?: string
): Promise<{ ciphertext: string; iv: string }> {
  const subtle = getSubtleCrypto();
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk);
  const iv = getRandomBytes(12);
  const encoded = new TextEncoder().encode(plaintext);

  const params: AesGcmParams = additionalData
    ? {
        name: "AES-GCM",
        iv,
        additionalData: new TextEncoder().encode(additionalData),
      }
    : { name: "AES-GCM", iv };

  const encrypted = await subtle.encrypt(params, aesKey, encoded);

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv.buffer),
  };
}

export async function decryptHandoverMessage(
  ciphertextBase64: string,
  ivBase64: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey,
  additionalData?: string
): Promise<string> {
  const subtle = getSubtleCrypto();
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk);
  const iv = new Uint8Array(base64ToArrayBuffer(ivBase64));

  const params: AesGcmParams = additionalData
    ? {
        name: "AES-GCM",
        iv,
        additionalData: new TextEncoder().encode(additionalData),
      }
    : { name: "AES-GCM", iv };

  const decrypted = await subtle.decrypt(
    params,
    aesKey,
    base64ToArrayBuffer(ciphertextBase64)
  );
  return new TextDecoder().decode(decrypted);
}

/**
 * Encrypts a user's ECDH keypair bundle with PBKDF2-SHA256 + AES-256-GCM
 * so it can be backed up and transferred between PC and Android without server access.
 */
export async function exportEncryptedKeyBackup(
  bundle: E2EEKeyPairBundle,
  passphrase: string
): Promise<string> {
  if (passphrase.length < 8) {
    throw new Error("Backup passphrase must be at least 8 characters.");
  }
  const subtle = getSubtleCrypto();
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const aesKey = await derivePassphraseAesKey(passphrase, salt, PBKDF2_ITERATIONS);

  const plaintext = new TextEncoder().encode(JSON.stringify(bundle));
  const encrypted = await subtle.encrypt({ name: "AES-GCM", iv }, aesKey, plaintext);
  const fingerprint = await computePublicKeyFingerprint(bundle.publicKeyJwk);

  const payload: EncryptedKeyBackup = {
    format: "device-bridge-e2ee-backup",
    version: BACKUP_FORMAT_VERSION,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    cipher: "AES-256-GCM",
    salt: arrayBufferToBase64(salt.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(encrypted),
    publicKeyFingerprint: fingerprint,
    exportedAt: new Date().toISOString(),
  };

  return JSON.stringify(payload, null, 2);
}

export async function decryptEncryptedKeyBackup(
  backupJson: string,
  passphrase: string
): Promise<E2EEKeyPairBundle> {
  let parsed: EncryptedKeyBackup;
  try {
    parsed = JSON.parse(backupJson) as EncryptedKeyBackup;
  } catch {
    throw new Error("Invalid backup file format (not valid JSON).");
  }

  if (
    parsed.format !== "device-bridge-e2ee-backup" ||
    parsed.cipher !== "AES-256-GCM" ||
    !parsed.salt ||
    !parsed.iv ||
    !parsed.ciphertext
  ) {
    throw new Error("Unrecognized Device Bridge E2EE backup format.");
  }

  const iterations = Math.min(Math.max(Number(parsed.iterations) || PBKDF2_ITERATIONS, 100_000), 1_000_000);
  const salt = new Uint8Array(base64ToArrayBuffer(parsed.salt));
  const iv = new Uint8Array(base64ToArrayBuffer(parsed.iv));
  const aesKey = await derivePassphraseAesKey(passphrase, salt, iterations);

  const subtle = getSubtleCrypto();
  let decrypted: ArrayBuffer;
  try {
    decrypted = await subtle.decrypt(
      { name: "AES-GCM", iv },
      aesKey,
      base64ToArrayBuffer(parsed.ciphertext)
    );
  } catch {
    throw new Error("Incorrect passphrase or corrupted/tampered backup file.");
  }

  const bundle = JSON.parse(new TextDecoder().decode(decrypted)) as E2EEKeyPairBundle;
  if (
    !isValidEcdhPublicKeyJwk(bundle.publicKeyJwk) ||
    !isValidEcdhPrivateKeyJwk(bundle.privateKeyJwk)
  ) {
    throw new Error("Decrypted backup does not contain a valid ECDH P-256 keypair.");
  }

  return bundle;
}

/**
 * Zero-upload client-side AES-256-GCM text vault encryption/decryption.
 */
export async function encryptVaultText(
  plaintext: string,
  passphrase: string
): Promise<string> {
  if (!plaintext) throw new Error("Enter text to encrypt.");
  if (passphrase.length < 6) {
    throw new Error("Passphrase must be at least 6 characters.");
  }
  const subtle = getSubtleCrypto();
  const salt = getRandomBytes(16);
  const iv = getRandomBytes(12);
  const aesKey = await derivePassphraseAesKey(passphrase, salt, PBKDF2_ITERATIONS);

  const encrypted = await subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    new TextEncoder().encode(plaintext)
  );

  const payload: EncryptedVaultPayload = {
    format: "device-bridge-vault",
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations: PBKDF2_ITERATIONS,
    cipher: "AES-256-GCM",
    salt: arrayBufferToBase64(salt.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(encrypted),
  };

  return JSON.stringify(payload, null, 2);
}

export async function decryptVaultText(
  encryptedJson: string,
  passphrase: string
): Promise<string> {
  let parsed: EncryptedVaultPayload;
  try {
    parsed = JSON.parse(encryptedJson) as EncryptedVaultPayload;
  } catch {
    throw new Error("Paste a valid Device Bridge Vault JSON payload.");
  }

  if (
    parsed.format !== "device-bridge-vault" ||
    parsed.cipher !== "AES-256-GCM" ||
    !parsed.salt ||
    !parsed.iv ||
    !parsed.ciphertext
  ) {
    throw new Error("Unrecognized Device Bridge Vault payload.");
  }

  const iterations = Math.min(Math.max(Number(parsed.iterations) || PBKDF2_ITERATIONS, 100_000), 1_000_000);
  const salt = new Uint8Array(base64ToArrayBuffer(parsed.salt));
  const iv = new Uint8Array(base64ToArrayBuffer(parsed.iv));
  const aesKey = await derivePassphraseAesKey(passphrase, salt, iterations);

  const subtle = getSubtleCrypto();
  try {
    const decrypted = await subtle.decrypt(
      { name: "AES-GCM", iv },
      aesKey,
      base64ToArrayBuffer(parsed.ciphertext)
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error("Wrong passphrase or tampered encrypted payload.");
  }
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: "Empty" | "Weak" | "Fair" | "Strong" | "Very Strong";
  entropyBits: number;
  feedback: string[];
} {
  if (!password) {
    return {
      score: 0,
      label: "Empty",
      entropyBits: 0,
      feedback: ["Enter a password to evaluate strength locally."],
    };
  }

  let pool = 0;
  const feedback: string[] = [];
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);

  if (hasLower) pool += 26;
  else feedback.push("Add lowercase letters.");
  if (hasUpper) pool += 26;
  else feedback.push("Add uppercase letters.");
  if (hasDigit) pool += 10;
  else feedback.push("Add numbers.");
  if (hasSymbol) pool += 33;
  else feedback.push("Add symbols (!@#$%^&*).");
  if (password.length < 12) feedback.push("Use at least 12 characters.");
  if (/(.)\1{2,}/.test(password)) feedback.push("Avoid repeating the same character 3+ times.");
  if (/password|123456|qwerty|admin|devicebridge/i.test(password)) {
    feedback.push("Avoid common words or brand names.");
    pool = Math.max(10, Math.floor(pool / 2));
  }

  const entropyBits = Math.round(password.length * Math.log2(Math.max(pool, 1)));
  let score = 1;
  let label: "Weak" | "Fair" | "Strong" | "Very Strong" = "Weak";
  if (entropyBits >= 80 && password.length >= 12) {
    score = 4;
    label = "Very Strong";
  } else if (entropyBits >= 60 && password.length >= 10) {
    score = 3;
    label = "Strong";
  } else if (entropyBits >= 40) {
    score = 2;
    label = "Fair";
  }

  return { score, label, entropyBits, feedback };
}
