"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Lock, Send, ShieldCheck } from "lucide-react";
import {
  computeSafetyNumber,
  decryptHandoverMessage,
  encryptHandoverMessage,
  getOrCreateUserKeyPair,
  isWebCryptoAvailable,
} from "@/lib/crypto/e2ee";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/utils";
import type { HandoverMessage } from "@/types/database";

interface DecryptedRow {
  id: string;
  senderId: string;
  plaintext: string;
  createdAt: string;
  verifiedE2EE: boolean;
}

export function E2EEHandoverChat({
  requestId,
  currentUserId,
  peerUserId,
  peerName,
  peerPublicKeyString,
  mySavedPublicKey,
}: {
  requestId: string;
  currentUserId: string;
  peerUserId: string;
  peerName: string;
  peerPublicKeyString: string | null | undefined;
  mySavedPublicKey: string | null | undefined;
}) {
  const [rows, setRows] = useState<DecryptedRow[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [safetyNumber, setSafetyNumber] = useState<string | null>(null);
  const [myKeys, setMyKeys] = useState<{
    publicKeyJwk: JsonWebKey;
    privateKeyJwk: JsonWebKey;
  } | null>(null);

  // Ensure current user has registered ECDH P-256 public key
  useEffect(() => {
    let active = true;
    async function initKeys() {
      if (!isWebCryptoAvailable()) {
        setStatusNote("Web Crypto unavailable in this browser.");
        return;
      }
      const pair = await getOrCreateUserKeyPair(currentUserId);
      if (!active) return;
      setMyKeys(pair);

      const serialized = JSON.stringify(pair.publicKeyJwk);
      if (mySavedPublicKey !== serialized) {
        const profRes = await fetch("/api/profile");
        if (profRes.ok) {
          const profData = (await profRes.json()) as {
            profile?: { full_name: string };
          };
          if (profData.profile?.full_name) {
            await fetch("/api/profile", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                full_name: profData.profile.full_name,
                e2ee_public_key: serialized,
              }),
            });
          }
        }
      }
    }
    void initKeys();
    return () => {
      active = false;
    };
  }, [currentUserId, mySavedPublicKey]);

  const loadMessages = useCallback(async () => {
    if (!myKeys) return;
    const res = await fetch(`/api/handover-messages?requestId=${requestId}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { messages: HandoverMessage[] };
    const peerKey = peerPublicKeyString
      ? (JSON.parse(peerPublicKeyString) as JsonWebKey)
      : null;

    const decrypted = await Promise.all(
      (data.messages ?? []).map(async (m) => {
        try {
          const otherKey =
            m.sender_id === currentUserId
              ? peerKey
              : (JSON.parse(m.sender_public_key) as JsonWebKey);
          if (!otherKey) {
            return {
              id: m.id,
              senderId: m.sender_id,
              plaintext: "[Encrypted message — awaiting peer E2EE public key]",
              createdAt: m.created_at,
              verifiedE2EE: true,
            };
          }
          const text = await decryptHandoverMessage(
            m.ciphertext,
            m.iv,
            myKeys.privateKeyJwk,
            otherKey
          );
          return {
            id: m.id,
            senderId: m.sender_id,
            plaintext: text,
            createdAt: m.created_at,
            verifiedE2EE: m.is_e2ee,
          };
        } catch {
          return {
            id: m.id,
            senderId: m.sender_id,
            plaintext: "[Ciphertext encrypted with another device key]",
            createdAt: m.created_at,
            verifiedE2EE: true,
          };
        }
      })
    );
    setRows(decrypted);
  }, [myKeys, requestId, currentUserId, peerPublicKeyString]);

  useEffect(() => {
    void loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    let active = true;
    async function calcSafety() {
      if (!myKeys || !peerPublicKeyString) {
        if (active) setSafetyNumber(null);
        return;
      }
      try {
        const peerJwk = JSON.parse(peerPublicKeyString) as JsonWebKey;
        const sn = await computeSafetyNumber(myKeys.publicKeyJwk, peerJwk);
        if (active) setSafetyNumber(sn);
      } catch {
        if (active) setSafetyNumber(null);
      }
    }
    void calcSafety();
    return () => {
      active = false;
    };
  }, [myKeys, peerPublicKeyString]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !myKeys) return;

    if (!peerPublicKeyString) {
      setStatusNote(
        `${peerName} has not initialized their E2EE key yet (they just need to open their dashboard once).`
      );
      return;
    }

    setSending(true);
    setStatusNote(null);
    try {
      const peerJwk = JSON.parse(peerPublicKeyString) as JsonWebKey;
      const { ciphertext, iv } = await encryptHandoverMessage(
        draft.trim(),
        myKeys.privateKeyJwk,
        peerJwk
      );

      const res = await fetch("/api/handover-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_id: requestId,
          recipient_id: peerUserId,
          ciphertext,
          iv,
          sender_public_key: JSON.stringify(myKeys.publicKeyJwk),
          is_e2ee: true,
        }),
      });

      if (res.ok) {
        setDraft("");
        await loadMessages();
      } else {
        const err = (await res.json()) as { error?: string };
        setStatusNote(err.error ?? "Failed to send encrypted message.");
      }
    } catch {
      setStatusNote("Encryption failed in browser.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-3.5 dark:border-brand-900 dark:bg-brand-950/30">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Lock className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
          <span>End-to-End Encrypted Handover Channel ({peerName})</span>
        </div>
        <Badge variant="green">
          <ShieldCheck className="h-3 w-3" /> ECDH P-256 + AES-GCM
        </Badge>
      </div>
      {safetyNumber && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-1.5 text-[10px]">
          <span className="font-mono text-emerald-700 dark:text-emerald-300">
            Safety #: {safetyNumber}
          </span>
          <a
            href="/security"
            className="font-semibold text-brand-600 underline hover:opacity-80 dark:text-brand-400"
          >
            Security Center
          </a>
        </div>
      )}

      <div className="max-h-44 space-y-2 overflow-y-auto rounded-lg bg-surface p-2.5 text-xs">
        {rows.length === 0 ? (
          <p className="py-3 text-center text-muted">
            No handover messages yet. Share pickup time, campus desk, or contact number securely (server stores only ciphertext).
          </p>
        ) : (
          rows.map((r) => (
            <div
              key={r.id}
              className={`flex flex-col ${
                r.senderId === currentUserId ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3 py-1.5 ${
                  r.senderId === currentUserId
                    ? "bg-brand-600 text-white"
                    : "bg-surface-elevated text-foreground"
                }`}
              >
                {r.plaintext}
              </div>
              <span className="mt-0.5 text-[10px] text-muted">
                {formatDateTime(r.createdAt)}
              </span>
            </div>
          ))
        )}
      </div>

      {statusNote && (
        <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{statusNote}</p>
      )}

      <form onSubmit={sendMessage} className="mt-2.5 flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Encrypted pickup location / time..."
          className="h-9 flex-1 rounded-xl border border-slate-300 bg-surface px-3 text-xs text-foreground focus:border-brand-500 focus:outline-none dark:border-slate-700"
        />
        <Button size="sm" type="submit" isLoading={sending} disabled={!draft.trim()}>
          <Send className="h-3.5 w-3.5" />
        </Button>
      </form>
    </div>
  );
}
