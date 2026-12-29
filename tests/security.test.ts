import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  computePublicKeyFingerprint,
  computeSafetyNumber,
  decryptEncryptedKeyBackup,
  decryptHandoverMessage,
  decryptVaultText,
  encryptHandoverMessage,
  encryptVaultText,
  evaluatePasswordStrength,
  exportEncryptedKeyBackup,
  generateE2EEKeyPair,
  isValidEcdhPrivateKeyJwk,
  isValidEcdhPublicKeyJwk,
} from "../src/lib/crypto/e2ee";
import {
  checkRateLimit,
  getRateLimitBucketCount,
} from "../src/lib/security/rate-limit";

describe("End-to-End Security Suite", () => {
  it("generates valid ECDH P-256 keys and rejects private keys in public-key validator", async () => {
    const pair = await generateE2EEKeyPair();
    expect(isValidEcdhPublicKeyJwk(pair.publicKeyJwk)).toBe(true);
    expect(isValidEcdhPublicKeyJwk(pair.privateKeyJwk)).toBe(false);
    expect(isValidEcdhPrivateKeyJwk(pair.privateKeyJwk)).toBe(true);
  });

  it("computes deterministic fingerprints and symmetric Safety Numbers (A,B === B,A)", async () => {
    const alice = await generateE2EEKeyPair();
    const bob = await generateE2EEKeyPair();

    const fp1 = await computePublicKeyFingerprint(alice.publicKeyJwk);
    const fp2 = await computePublicKeyFingerprint(alice.publicKeyJwk);
    expect(fp1).toBe(fp2);
    expect(fp1).toMatch(/^[0-9A-F]{4}(-[0-9A-F]{4}){7}$/);

    const snAB = await computeSafetyNumber(alice.publicKeyJwk, bob.publicKeyJwk);
    const snBA = await computeSafetyNumber(bob.publicKeyJwk, alice.publicKeyJwk);
    expect(snAB).toBe(snBA);
    expect(snAB.split(" ").length).toBe(12);
  });

  it("encrypts and decrypts handover messages with optional AAD binding", async () => {
    const student = await generateE2EEKeyPair();
    const donor = await generateE2EEKeyPair();
    const aad = "req-12345";
    const plaintext = "Meet at Innovation Block Desk 2 at 3:30 PM";

    const enc = await encryptHandoverMessage(
      plaintext,
      student.privateKeyJwk,
      donor.publicKeyJwk,
      aad
    );
    expect(enc.ciphertext).not.toContain("Innovation Block");

    const dec = await decryptHandoverMessage(
      enc.ciphertext,
      enc.iv,
      donor.privateKeyJwk,
      student.publicKeyJwk,
      aad
    );
    expect(dec).toBe(plaintext);

    // Wrong AAD must fail GCM authentication
    await expect(
      decryptHandoverMessage(
        enc.ciphertext,
        enc.iv,
        donor.privateKeyJwk,
        student.publicKeyJwk,
        "req-wrong"
      )
    ).rejects.toThrow();
  });

  it("exports and restores PBKDF2 + AES-256-GCM encrypted key backups safely", async () => {
    const pair = await generateE2EEKeyPair();
    const backup = await exportEncryptedKeyBackup(pair, "Bridge!Strong2026");

    expect(backup).toContain("device-bridge-e2ee-backup");
    expect(backup).not.toContain(pair.privateKeyJwk.d ?? "NEVER");

    const restored = await decryptEncryptedKeyBackup(backup, "Bridge!Strong2026");
    expect(restored.publicKeyJwk.x).toBe(pair.publicKeyJwk.x);
    expect(restored.privateKeyJwk.d).toBe(pair.privateKeyJwk.d);

    await expect(
      decryptEncryptedKeyBackup(backup, "WrongPassphrase!")
    ).rejects.toThrow(/Incorrect passphrase/i);
  });

  it("encrypts and decrypts zero-upload Vault text and rejects tampered payloads", async () => {
    const secret = "Pickup code: 482910 — bring Student ID card";
    const encrypted = await encryptVaultText(secret, "VaultPass#99");
    expect(encrypted).not.toContain("482910");

    const decrypted = await decryptVaultText(encrypted, "VaultPass#99");
    expect(decrypted).toBe(secret);

    const parsed = JSON.parse(encrypted) as { ciphertext: string };
    parsed.ciphertext = parsed.ciphertext.slice(0, -4) + "AAAA";
    await expect(
      decryptVaultText(JSON.stringify(parsed), "VaultPass#99")
    ).rejects.toThrow(/Wrong passphrase|tampered/i);
  });

  it("evaluates password strength accurately", () => {
    expect(evaluatePasswordStrength("").label).toBe("Empty");
    expect(evaluatePasswordStrength("password123").score).toBeLessThanOrEqual(2);
    expect(evaluatePasswordStrength("X9!vQ#72Lm$kP4zW").label).toBe("Very Strong");
  });

  it("enforces bounded rate limiting and blocks floods", () => {
    const key = `test-sec-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(getRateLimitBucketCount()).toBeGreaterThan(0);
  });
});
