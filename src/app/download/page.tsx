import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { DownloadAppClient } from "@/components/features/DownloadAppClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Download Device Bridge App (Android APK & Global PWA)",
  description:
    "Download the official Device Bridge Android APK free worldwide or install the app on iPhone, iPad, Windows, and macOS.",
  alternates: { canonical: "/download" },
};

export default async function DownloadPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <DownloadAppClient />
      <Footer />
    </AppShell>
  );
}
