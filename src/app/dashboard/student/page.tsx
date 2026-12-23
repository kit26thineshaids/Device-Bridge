import React from "react";
import { redirect } from "next/navigation";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { listRequestsForUser } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { StudentDashboardClient } from "@/components/features/StudentDashboardClient";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  if (!profile) {
    redirect("/auth/student");
  }
  if (profile.role === "admin") {
    redirect("/admin");
  }
  if (profile.role === "donor" || profile.role === "faculty_senior") {
    redirect("/dashboard/donor");
  }
  if (profile.role === "student" && !profile.is_verified) {
    redirect("/auth/student?pending=approval");
  }

  const requests = await listRequestsForUser(profile);

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <StudentDashboardClient profile={profile} initialRequests={requests} />
    </AppShell>
  );
}
