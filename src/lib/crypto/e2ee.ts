/**
 * Client-side End-to-End Encryption (E2EE) using Web Crypto API:
 * - ECDH (P-256) asymmetric keypair per user
 * - AES-GCM (256-bit) symmetric encryption derived via ECDH shared secret
 *
 * Private key JWK stays in browser localStorage (never sent to server).
 * Only the public key JWK is published to profiles.e2ee_public_key.
 */

const STORAGE_KEY_PREFIX = "dbp_e2ee_keypair_";

export interface E2EEKeyPairBundle {
  publicKeyJwk: JsonWebKey;
  privateKeyJwk: JsonWebKey;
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
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function isWebCryptoAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.crypto?.subtle) &&
    Boolean(window.crypto?.getRandomValues)
  );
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
      return JSON.parse(existing) as E2EEKeyPairBundle;
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  }

  const keyPair = await window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"]
  );

  const publicKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const privateKeyJwk = await window.crypto.subtle.exportKey("jwk", keyPair.privateKey);
  const bundle: E2EEKeyPairBundle = { publicKeyJwk, privateKeyJwk };

  window.localStorage.setItem(storageKey, JSON.stringify(bundle));
  return bundle;
}

async function deriveSharedAesKey(
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<CryptoKey> {
  const myPrivateKey = await window.crypto.subtle.importKey(
    "jwk",
    myPrivateKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveKey"]
  );

  const peerPublicKey = await window.crypto.subtle.importKey(
    "jwk",
    peerPublicKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  return window.crypto.subtle.deriveKey(
    { name: "ECDH", public: peerPublicKey },
    myPrivateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptHandoverMessage(
  plaintext: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<{ ciphertext: string; iv: string }> {
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);

  const encrypted = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    encoded
  );

  return {
    ciphertext: arrayBufferToBase64(encrypted),
    iv: arrayBufferToBase64(iv.buffer),
  };
}

export async function decryptHandoverMessage(
  ciphertextBase64: string,
  ivBase64: string,
  myPrivateKeyJwk: JsonWebKey,
  peerPublicKeyJwk: JsonWebKey
): Promise<string> {
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk);
  const decrypted = await window.crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(base64ToArrayBuffer(ivBase64)) },
    aesKey,
    base64ToArrayBuffer(ciphertextBase64)
  );
  return new TextDecoder().decode(decrypted);
}
