import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { AuthPortal } from "@/components/features/AuthPortal";

export default async function DonorAuthPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  return (
    <AppShell profile={profile} isDemoMode={isDemoMode} showChatbot={false}>
      <AuthPortal portalRole="donor" isDemoMode={isDemoMode} />
    </AppShell>
  );
}
