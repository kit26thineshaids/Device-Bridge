import { describe, expect, it } from "vitest";
import crypto from "node:crypto";

describe("End-to-End Encryption (ECDH P-256 + AES-GCM) Compatibility", () => {
  it("derives identical shared AES-256-GCM keys between Student and Donor and decrypts ciphertext", async () => {
    const subtle = crypto.webcrypto.subtle;

    const studentKeys = await subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"]
    );
    const donorKeys = await subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"]
    );

    const studentAes = await subtle.deriveKey(
      { name: "ECDH", public: donorKeys.publicKey },
      studentKeys.privateKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );

    const donorAes = await subtle.deriveKey(
      { name: "ECDH", public: studentKeys.publicKey },
      donorKeys.privateKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );

    const iv = crypto.webcrypto.getRandomValues(new Uint8Array(12));
    const secretPickupMessage = "Meet at Innovation Block Room 204 at 4:00 PM. Phone: 98765-43210";
    const encrypted = await subtle.encrypt(
      { name: "AES-GCM", iv },
      studentAes,
      new TextEncoder().encode(secretPickupMessage)
    );

    // Server only sees ciphertext (cannot equal plaintext)
    const ciphertextStr = Buffer.from(encrypted).toString("base64");
    expect(ciphertextStr).not.toContain("98765-43210");

    const decrypted = await subtle.decrypt(
      { name: "AES-GCM", iv },
      donorAes,
      encrypted
    );
    expect(new TextDecoder().decode(decrypted)).toBe(secretPickupMessage);
  });
});
