"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import {
  clearLocalUserKeys,
  computePublicKeyFingerprint,
  computeSafetyNumber,
  decryptEncryptedKeyBackup,
  decryptVaultText,
  encryptVaultText,
  evaluatePasswordStrength,
  exportEncryptedKeyBackup,
  getOrCreateUserKeyPair,
  isValidEcdhPublicKeyJwk,
  isWebCryptoAvailable,
  rotateUserKeyPair,
  saveUserKeyPair,
  type E2EEKeyPairBundle,
} from "@/lib/crypto/e2ee";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import type { Profile } from "@/types/database";

type TabId = "keys" | "vault" | "password" | "posture";

const GUEST_KEY_ID = "guest-local-device";

export function SecurityCenterClient({ profile }: { profile: Profile | null }) {
  const userId = profile?.id ?? GUEST_KEY_ID;
  const [tab, setTab] = useState<TabId>("keys");
  const [cryptoOk, setCryptoOk] = useState(true);
  const [bundle, setBundle] = useState<E2EEKeyPairBundle | null>(null);
  const [fingerprint, setFingerprint] = useState<string>("");
  const [copiedFp, setCopiedFp] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err" | "warn";
    text: string;
  } | null>(null);

  // Key rotation / publish
  const [rotating, setRotating] = useState(false);
  const [showPublicKey, setShowPublicKey] = useState(false);

  // Peer Safety Number verification
  const [peerKeyInput, setPeerKeyInput] = useState("");
  const [safetyNumber, setSafetyNumber] = useState<string | null>(null);
  const [peerFp, setPeerFp] = useState<string | null>(null);

  // Encrypted key backup / restore
  const [backupPass, setBackupPass] = useState("");
  const [restorePass, setRestorePass] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [busyBackup, setBusyBackup] = useState(false);

  // Zero-upload E2EE Vault
  const [vaultMode, setVaultMode] = useState<"encrypt" | "decrypt">("encrypt");
  const [vaultInput, setVaultInput] = useState("");
  const [vaultPass, setVaultPass] = useState("");
  const [vaultOutput, setVaultOutput] = useState("");
  const [vaultBusy, setVaultBusy] = useState(false);
  const [copiedVault, setCopiedVault] = useState(false);

  // Password Entropy Checker
  const [pwCheck, setPwCheck] = useState("");
  const [showPw, setShowPw] = useState(false);
  const pwEval = useMemo(() => evaluatePasswordStrength(pwCheck), [pwCheck]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!isWebCryptoAvailable()) {
        if (active) setCryptoOk(false);
        return;
      }
      try {
        const pair = await getOrCreateUserKeyPair(userId);
        const fp = await computePublicKeyFingerprint(pair.publicKeyJwk);
        if (!active) return;
        setBundle(pair);
        setFingerprint(fp);
      } catch (err) {
        if (active) {
          setStatusMsg({
            type: "err",
            text: err instanceof Error ? err.message : "Failed to initialize Web Crypto keys.",
          });
        }
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [userId]);

  const publishPublicKeyToProfile = async (pubJwk: JsonWebKey) => {
    if (!profile) return;
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: profile.full_name,
        e2ee_public_key: JSON.stringify(pubJwk),
      }),
    });
    if (!res.ok) {
      throw new Error("Key saved locally, but failed to sync public key to server profile.");
    }
  };

  const handleCopy = async (text: string, which: "fp" | "vault" | "pub") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "fp") {
        setCopiedFp(true);
        setTimeout(() => setCopiedFp(false), 1800);
      } else if (which === "vault") {
        setCopiedVault(true);
        setTimeout(() => setCopiedVault(false), 1800);
      } else {
        setStatusMsg({ type: "ok", text: "Public key JSON copied to clipboard." });
      }
    } catch {
      setStatusMsg({ type: "err", text: "Clipboard unavailable in this browser." });
    }
  };

  const handleRotateKeys = async () => {
    const confirmed = window.confirm(
      "Rotate your ECDH P-256 keypair? Older encrypted handover messages encrypted with your previous device key will no longer decrypt unless you restore an encrypted backup first."
    );
    if (!confirmed) return;

    setRotating(true);
    setStatusMsg(null);
    try {
      const next = await rotateUserKeyPair(userId);
      const nextFp = await computePublicKeyFingerprint(next.publicKeyJwk);
      setBundle(next);
      setFingerprint(nextFp);
      setSafetyNumber(null);

      if (profile) {
        await publishPublicKeyToProfile(next.publicKeyJwk);
        setStatusMsg({
          type: "ok",
          text: "New ECDH P-256 keypair generated & public key published to your profile.",
        });
      } else {
        setStatusMsg({
          type: "ok",
          text: "New local ECDH P-256 keypair generated. Sign in to sync your public key.",
        });
      }
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Key rotation failed.",
      });
    } finally {
      setRotating(false);
    }
  };

  const handleExportBackup = async () => {
    if (!bundle) return;
    setBusyBackup(true);
    setStatusMsg(null);
    try {
      const encrypted = await exportEncryptedKeyBackup(bundle, backupPass);
      const blob = new Blob([encrypted], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `device-bridge-e2ee-backup-${fingerprint.slice(0, 9)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setBackupPass("");
      setStatusMsg({
        type: "ok",
        text: "Encrypted key backup downloaded (PBKDF2-SHA256 310k + AES-256-GCM). Keep your passphrase safe!",
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Backup export failed.",
      });
    } finally {
      setBusyBackup(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRestoreText(text);
    setStatusMsg({ type: "ok", text: `Loaded backup file "${file.name}". Enter passphrase to decrypt.` });
  };

  const handleImportBackup = async () => {
    if (!restoreText.trim()) {
      setStatusMsg({ type: "err", text: "Upload or paste a backup JSON file first." });
      return;
    }
    setBusyBackup(true);
    setStatusMsg(null);
    try {
      const restored = await decryptEncryptedKeyBackup(restoreText, restorePass);
      saveUserKeyPair(userId, restored);
      const fp = await computePublicKeyFingerprint(restored.publicKeyJwk);
      setBundle(restored);
      setFingerprint(fp);
      setRestorePass("");
      setRestoreText("");
      if (profile) {
        await publishPublicKeyToProfile(restored.publicKeyJwk);
      }
      setStatusMsg({
        type: "ok",
        text: "E2EE keypair restored locally and verified! Public key synced.",
      });
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Backup restore failed.",
      });
    } finally {
      setBusyBackup(false);
    }
  };

  const handleClearKeys = () => {
    const confirmed = window.confirm(
      "Wipe your private E2EE key from THIS device? Only do this on a shared computer after downloading an encrypted backup."
    );
    if (!confirmed) return;
    clearLocalUserKeys(userId);
    setBundle(null);
    setFingerprint("");
    setSafetyNumber(null);
    setStatusMsg({
      type: "warn",
      text: "Local private key wiped from this browser. Reload this page to generate a fresh keypair or import your backup.",
    });
  };

  const handleVerifyPeer = async () => {
    if (!bundle) return;
    setStatusMsg(null);
    try {
      const parsed = JSON.parse(peerKeyInput.trim()) as unknown;
      if (!isValidEcdhPublicKeyJwk(parsed)) {
        throw new Error("That is not a valid ECDH P-256 public key JWK (private keys are rejected).");
      }
      const [sn, pfp] = await Promise.all([
        computeSafetyNumber(bundle.publicKeyJwk, parsed),
        computePublicKeyFingerprint(parsed),
      ]);
      setSafetyNumber(sn);
      setPeerFp(pfp);
      setStatusMsg({
        type: "ok",
        text: "Safety Number computed. Compare it with your peer in person or on a voice call.",
      });
    } catch (err) {
      setSafetyNumber(null);
      setPeerFp(null);
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Invalid peer public key JSON.",
      });
    }
  };

  const handleVaultRun = async () => {
    setVaultBusy(true);
    setStatusMsg(null);
    setVaultOutput("");
    try {
      if (vaultMode === "encrypt") {
        const res = await encryptVaultText(vaultInput, vaultPass);
        setVaultOutput(res);
      } else {
        const res = await decryptVaultText(vaultInput, vaultPass);
        setVaultOutput(res);
      }
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Vault operation failed.",
      });
    } finally {
      setVaultBusy(false);
    }
  };

  const postureItems = [
    {
      label: "Transport Layer (TLS / HSTS)",
      status: "ACTIVE",
      variant: "green" as const,
      detail: "HTTPS enforced with 2-year HSTS preload across web, APK & Electron.",
    },
    {
      label: "Content Security Policy & Isolation",
      status: "HARDENED",
      variant: "green" as const,
      detail: "Strict CSP, object-src 'none', COOP, CORP, Origin-Agent-Cluster & nosniff.",
    },
    {
      label: "Web Crypto E2EE (Handover & Vault)",
      status: cryptoOk ? "READY" : "UNAVAILABLE",
      variant: cryptoOk ? ("green" as const) : ("red" as const),
      detail: "ECDH P-256 + AES-256-GCM + PBKDF2-SHA256 (310,000 rounds). Private keys never leave your device.",
    },
    {
      label: "Database Row-Level Security (RLS)",
      status: "ACTIVE",
      variant: "green" as const,
      detail: "Role-scoped Postgres policies isolate student, donor, faculty & admin rows.",
    },
    {
      label: "Brute-Force & Flood Protection",
      status: "ACTIVE",
      variant: "blue" as const,
      detail: "Per-IP + per-email login throttling, handover rate limits & bounded memory caps.",
    },
    {
      label: "AI Safety Bot & Overdue Guard",
      status: "ACTIVE",
      variant: "green" as const,
      detail: "Automated 18+ moderation, 2-day return warning & due-date account lock.",
    },
    {
      label: "Web, Mobile PWA & Desktop Sandboxing",
      status: "HARDENED",
      variant: "green" as const,
      detail: "Strict allowlist (no wildcard *.vercel.app), no file:// access, safe protocol filter. Standalone Android APK is paused for maintenance.",
    },
    {
      label: "Installer Code Signing",
      status: "TRANSPARENT",
      variant: "amber" as const,
      detail: "Desktop installers are unsigned open-source GitHub Actions builds. Android APK is currently under maintenance.",
    },
  ];

  const tabs: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "keys", label: "E2EE Key Manager", icon: Fingerprint },
    { id: "vault", label: "Zero-Upload Vault", icon: Lock },
    { id: "password", label: "Password Checker", icon: KeyRound },
    { id: "posture", label: "Security Posture", icon: ShieldCheck },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="green" className="mb-3 font-mono text-[11px] uppercase tracking-wider">
            <ShieldCheck className="h-3.5 w-3.5" /> End-to-End Security Suite
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Security <span className="gradient-text">Center</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            All cryptographic operations run <strong>100% locally in your browser</strong> using
            the native Web Crypto API. Private keys, backup passphrases, and vault contents are
            never sent to Device Bridge servers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={profile ? "blue" : "amber"} className="px-3 py-1.5 font-mono text-[11px]">
            {profile ? `SESSION: ${profile.role.toUpperCase()}` : "LOCAL GUEST MODE"}
          </Badge>
          {!profile && (
            <Link href="/auth/student">
              <Button size="sm" variant="outline">
                Sign in to sync key
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setStatusMsg(null);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-all sm:text-sm ${
                active
                  ? "border-brand-500 bg-brand-500/15 text-brand-700 shadow-sm dark:text-brand-300"
                  : "border-border bg-surface text-muted hover:border-brand-400/60 hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          className={`mb-6 flex items-start gap-2.5 rounded-2xl border p-4 text-sm ${
            statusMsg.type === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : statusMsg.type === "warn"
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                : "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
          }`}
        >
          {statusMsg.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* TAB 1: E2EE KEY MANAGER */}
      {tab === "keys" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Fingerprint className="h-5 w-5 text-brand-600 dark:text-brand-400" />
                <h2 className="text-lg font-bold text-foreground">Your Device E2EE Keypair</h2>
              </div>
              <Badge variant={bundle ? "green" : "amber"} className="font-mono text-[10px]">
                {bundle ? "ECDH P-256" : "NO KEY"}
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-muted">
              Used to encrypt laptop handover chats end-to-end. Only your <strong>public key</strong>{" "}
              is stored on your profile.
            </p>

            <div className="mt-4 rounded-xl border border-border bg-surface-elevated p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                SHA-256 Public Key Fingerprint
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <code className="break-all font-mono text-xs font-bold text-brand-600 sm:text-sm dark:text-brand-400">
                  {fingerprint || "Generating / Wiped..."}
                </code>
                {fingerprint && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopy(fingerprint, "fp")}
                  >
                    {copiedFp ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                )}
              </div>
            </div>

            {bundle && (
              <div className="mt-4">
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowPublicKey((v) => !v)}
                  >
                    {showPublicKey ? "Hide" : "Show"} Public Key JWK
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopy(JSON.stringify(bundle.publicKeyJwk), "pub")}
                  >
                    Copy Public Key
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={rotating}
                    onClick={() => void handleRotateKeys()}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Rotate Keypair
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-500 hover:bg-rose-500/10"
                    onClick={handleClearKeys}
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Wipe Local Key
                  </Button>
                </div>

                {showPublicKey && (
                  <pre className="mt-3 max-h-40 overflow-auto rounded-xl border border-border bg-black/50 p-3 font-mono text-[11px] text-emerald-300">
                    {JSON.stringify(bundle.publicKeyJwk, null, 2)}
                  </pre>
                )}
              </div>
            )}

            {/* Peer Safety Number */}
            <div className="mt-6 border-t border-border pt-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
                <Shield className="h-4 w-4 text-cyan-500" />
                Verify Peer Safety Number (Anti-MITM)
              </h3>
              <p className="mt-1 text-xs text-muted">
                Paste another user&apos;s public key JWK to compute the shared 60-digit Safety
                Number. It matches identically on both devices.
              </p>
              <textarea
                rows={3}
                value={peerKeyInput}
                onChange={(e) => setPeerKeyInput(e.target.value)}
                placeholder='{"kty":"EC","crv":"P-256","x":"...","y":"..."}'
                className="mt-2.5 w-full rounded-xl border border-border bg-surface-elevated p-3 font-mono text-xs text-foreground focus:border-brand-500 focus:outline-none"
              />
              <Button
                size="sm"
                className="mt-2"
                onClick={() => void handleVerifyPeer()}
                disabled={!bundle || !peerKeyInput.trim()}
              >
                Compute Safety Number
              </Button>

              {safetyNumber && (
                <div className="mt-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3">
                  <p className="text-[11px] font-semibold uppercase text-cyan-600 dark:text-cyan-300">
                    Shared 60-Digit Safety Number
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tracking-wider text-foreground">
                    {safetyNumber}
                  </p>
                  {peerFp && (
                    <p className="mt-1 font-mono text-[11px] text-muted">
                      Peer Fingerprint: {peerFp}
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>

          <div className="space-y-6">
            {/* Export Encrypted Backup */}
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <Download className="h-5 w-5 text-emerald-500" />
                <h2 className="text-lg font-bold text-foreground">Export Encrypted Key Backup</h2>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                Move your private E2EE key safely between your PC, browsers, and mobile Web App.
                Encrypted locally with <strong>PBKDF2-SHA256 (310,000 rounds) + AES-256-GCM</strong>.
              </p>
              <input
                type="password"
                value={backupPass}
                onChange={(e) => setBackupPass(e.target.value)}
                placeholder="Choose a backup passphrase (min 8 chars)"
                className="mt-4 h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand-500 focus:outline-none"
              />
              <Button
                className="mt-3 w-full"
                onClick={() => void handleExportBackup()}
                isLoading={busyBackup}
                disabled={!bundle || backupPass.length < 8}
                leftIcon={<Download className="h-4 w-4" />}
              >
                Download Encrypted Backup (.json)
              </Button>
            </Card>

            {/* Restore Encrypted Backup */}
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <Upload className="h-5 w-5 text-brand-500" />
                <h2 className="text-lg font-bold text-foreground">Restore Key Backup</h2>
              </div>
              <p className="mt-1.5 text-xs text-muted">
                Decrypt a previously exported <code>device-bridge-e2ee-backup</code> file and
                restore your identity on this device.
              </p>
              <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-elevated px-4 py-3 text-xs font-semibold text-foreground hover:border-brand-500">
                <Upload className="h-4 w-4 text-brand-500" />
                <span>Choose backup .json file</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleRestoreFile}
                  className="hidden"
                />
              </label>
              <textarea
                rows={2}
                value={restoreText}
                onChange={(e) => setRestoreText(e.target.value)}
                placeholder="Or paste encrypted backup JSON..."
                className="mt-2.5 w-full rounded-xl border border-border bg-surface-elevated p-2.5 font-mono text-[11px] text-foreground focus:border-brand-500 focus:outline-none"
              />
              <input
                type="password"
                value={restorePass}
                onChange={(e) => setRestorePass(e.target.value)}
                placeholder="Enter backup passphrase"
                className="mt-2.5 h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand-500 focus:outline-none"
              />
              <Button
                variant="secondary"
                className="mt-3 w-full"
                onClick={() => void handleImportBackup()}
                isLoading={busyBackup}
                disabled={!restoreText.trim() || !restorePass}
                leftIcon={<Unlock className="h-4 w-4" />}
              >
                Decrypt &amp; Restore Keypair
              </Button>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: ZERO-UPLOAD VAULT */}
      {tab === "vault" && (
        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
                <Lock className="h-5 w-5 text-emerald-500" />
                Zero-Upload AES-256-GCM Text Vault
              </h2>
              <p className="mt-1 text-xs text-muted">
                Encrypt sensitive notes, pickup PINs, Wi-Fi passwords, or recovery codes locally.
                Zero bytes leave your browser.
              </p>
            </div>
            <div className="flex rounded-xl border border-border bg-surface-elevated p-1">
              <button
                type="button"
                onClick={() => {
                  setVaultMode("encrypt");
                  setVaultOutput("");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  vaultMode === "encrypt" ? "bg-brand-600 text-white" : "text-muted"
                }`}
              >
                Encrypt
              </button>
              <button
                type="button"
                onClick={() => {
                  setVaultMode("decrypt");
                  setVaultOutput("");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  vaultMode === "decrypt" ? "bg-brand-600 text-white" : "text-muted"
                }`}
              >
                Decrypt
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-foreground">
                {vaultMode === "encrypt" ? "Plaintext to Encrypt" : "Encrypted Vault JSON"}
              </label>
              <textarea
                rows={7}
                value={vaultInput}
                onChange={(e) => setVaultInput(e.target.value)}
                placeholder={
                  vaultMode === "encrypt"
                    ? "Enter sensitive note, handover instructions, or recovery code..."
                    : '{"format":"device-bridge-vault",...}'
                }
                className="w-full rounded-xl border border-border bg-surface-elevated p-3 font-mono text-xs text-foreground focus:border-brand-500 focus:outline-none"
              />
              <input
                type="password"
                value={vaultPass}
                onChange={(e) => setVaultPass(e.target.value)}
                placeholder="Passphrase (min 6 characters)"
                className="h-10 w-full rounded-xl border border-border bg-surface-elevated px-3 text-sm text-foreground focus:border-brand-500 focus:outline-none"
              />
              <Button
                className="w-full"
                isLoading={vaultBusy}
                disabled={!vaultInput.trim() || vaultPass.length < 6}
                onClick={() => void handleVaultRun()}
                leftIcon={
                  vaultMode === "encrypt" ? (
                    <Lock className="h-4 w-4" />
                  ) : (
                    <Unlock className="h-4 w-4" />
                  )
                }
              >
                {vaultMode === "encrypt" ? "Encrypt Locally (AES-256-GCM)" : "Decrypt Locally"}
              </Button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-foreground">
                  {vaultMode === "encrypt" ? "Encrypted Output (Safe to Share)" : "Decrypted Output"}
                </label>
                {vaultOutput && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopy(vaultOutput, "vault")}
                    leftIcon={
                      copiedVault ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
                    }
                  >
                    {copiedVault ? "Copied" : "Copy"}
                  </Button>
                )}
              </div>
              <textarea
                readOnly
                rows={9}
                value={vaultOutput}
                placeholder="Encrypted ciphertext or decrypted plaintext appears here..."
                className="w-full rounded-xl border border-border bg-black/40 p-3 font-mono text-xs text-emerald-300 focus:outline-none"
              />
              <p className="font-mono text-[11px] text-muted">
                Cipher: AES-256-GCM • KDF: PBKDF2-SHA256 (310,000 iterations) • Random 128-bit salt + 96-bit IV
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* TAB 3: PASSWORD STRENGTH CHECKER */}
      {tab === "password" && (
        <Card className="mx-auto max-w-2xl p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            <KeyRound className="h-5 w-5 text-brand-500" />
            Offline Password Strength &amp; Entropy Checker
          </h2>
          <p className="mt-1 text-xs text-muted">
            Evaluated completely in memory — never sent over the network and never saved.
          </p>

          <div className="relative mt-4">
            <input
              type={showPw ? "text" : "password"}
              value={pwCheck}
              onChange={(e) => setPwCheck(e.target.value)}
              placeholder="Type a test password..."
              className="h-11 w-full rounded-xl border border-border bg-surface-elevated px-3 pr-11 font-mono text-sm text-foreground focus:border-brand-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label="Toggle password visibility"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs font-semibold">
            <span className="text-foreground">Strength: {pwEval.label}</span>
            <span className="font-mono text-brand-600 dark:text-brand-400">
              {pwEval.entropyBits} bits entropy
            </span>
          </div>

          <div className="mt-2 grid grid-cols-4 gap-2">
            {[1, 2, 3, 4].map((level) => (
              <div
                key={level}
                className={`h-2 rounded-full transition-colors ${
                  pwEval.score >= level
                    ? pwEval.score === 4
                      ? "bg-emerald-500"
                      : pwEval.score === 3
                        ? "bg-cyan-500"
                        : pwEval.score === 2
                          ? "bg-amber-500"
                          : "bg-rose-500"
                    : "bg-surface-elevated"
                }`}
              />
            ))}
          </div>

          {pwEval.feedback.length > 0 && (
            <ul className="mt-4 space-y-1.5 text-xs text-muted">
              {pwEval.feedback.map((tip) => (
                <li key={tip} className="flex items-center gap-2">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* TAB 4: LIVE SECURITY POSTURE */}
      {tab === "posture" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {postureItems.map((item) => (
              <Card key={item.label} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground">{item.label}</h3>
                  <Badge variant={item.variant} className="font-mono text-[10px]">
                    {item.status}
                  </Badge>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">{item.detail}</p>
              </Card>
            ))}
          </div>

          <Card className="border-amber-500/40 bg-amber-500/5 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Honest Security Transparency
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted">
              <li>
                <strong>Rate Limiting:</strong> Current API limits use a bounded in-memory fixed
                window per serverless instance (add Redis/Upstash for strict global limits).
              </li>
              <li>
                <strong>Supabase Auth Leaked-Password Check:</strong> Must be toggled ON in the
                Supabase Dashboard (<em>Auth → Settings → Leaked password protection</em>).
              </li>
              <li>
                <strong>Private Keys &amp; Browser Storage:</strong> ECDH private keys live in
                localStorage on your device. Use <strong>Export Encrypted Key Backup</strong> if you
                switch devices, and click <strong>Wipe Local Key</strong> on shared lab PCs.
              </li>
              <li>
                <strong>Desktop Builds:</strong> Built transparently from open-source
                GitHub Actions workflows; unsigned PC installers show standard OS install prompts.
                The standalone Android APK is temporarily paused for maintenance.
              </li>
            </ul>
          </Card>
        </div>
      )}
    </main>
  );
}
