import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { DownloadAppClient } from "@/components/features/DownloadAppClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Download Device Bridge App (Windows, Mac, Linux & Web App)",
  description:
    "Download Device Bridge free worldwide for Windows PC (.exe), macOS (.dmg), Linux (.AppImage), and installable Web App (iPhone, iPad & Android).",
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
