import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { getAdminOverviewData } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { AdminDashboardClient } from "@/components/features/AdminDashboardClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  if (!profile) {
    redirect("/auth/admin");
  }
  if (profile.role !== "admin") {
    redirect("/unauthorized");
  }

  const overview = await getAdminOverviewData();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode} showChatbot={false}>
      <AdminDashboardClient initialData={overview} />
    </AppShell>
  );
}
