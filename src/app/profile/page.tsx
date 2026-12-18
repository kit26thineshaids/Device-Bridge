import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { ProfileEditor } from "@/components/features/ProfileEditor";

export default async function ProfilePage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  if (!profile) {
    redirect("/auth/student");
  }
  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <ProfileEditor initialProfile={profile} />
    </AppShell>
  );
}
