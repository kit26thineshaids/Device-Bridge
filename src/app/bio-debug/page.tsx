import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { BioDebugClient } from "@/components/features/BioDebugClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bio Debug — Bio Lab Simulator & Case Detective",
  description:
    "Fix PCR protocol errors, Punnett square crosses, food web energy laws, enzyme graphs, buffer pH dilutions, and clinical diagnoses with interactive lab calculators and profile points.",
  alternates: { canonical: "/bio-debug" },
};

export default async function BioDebugPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();
  const totalPoints =
    (profile?.quiz_points ?? 0) +
    (profile?.debug_points ?? 0) +
    (profile?.solve_points ?? 0);

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <BioDebugClient
        isSignedIn={Boolean(profile)}
        initialDebugPoints={profile?.debug_points ?? 0}
        initialDebugSolved={profile?.debug_solved ?? 0}
        initialDebugStreak={profile?.debug_streak ?? 0}
        initialTotalPoints={totalPoints}
      />
      <Footer />
    </AppShell>
  );
}
