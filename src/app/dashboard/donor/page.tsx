import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { listOwnerLaptops, listRequestsForUser } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { DonorDashboardClient } from "@/components/features/DonorDashboardClient";

export const dynamic = "force-dynamic";

export default async function DonorDashboardPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  if (!profile) {
    redirect("/auth/donor");
  }
  if (profile.role === "student") {
    redirect("/dashboard/student");
  }
  if (profile.role === "admin") {
    redirect("/admin");
  }

  const [laptops, requests] = await Promise.all([
    listOwnerLaptops(profile.id),
    listRequestsForUser(profile),
  ]);

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <DonorDashboardClient
        profile={profile}
        initialLaptops={laptops}
        initialRequests={requests}
      />
    </AppShell>
  );
}
