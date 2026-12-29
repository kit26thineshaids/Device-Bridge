import React from "react";
import type { Metadata } from "next";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { SecurityCenterClient } from "@/components/features/SecurityCenterClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Security Center & End-to-End Encryption — Device Bridge",
  description:
    "Manage your Web Crypto ECDH P-256 keys, verify peer Safety Numbers, export encrypted key backups, use the zero-upload AES-256-GCM vault, and inspect live security posture.",
};

export default async function SecurityPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <SecurityCenterClient profile={profile} />
      <Footer />
    </AppShell>
  );
}
