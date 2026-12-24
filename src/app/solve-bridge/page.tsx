import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { SolveBridgeClient } from "@/components/features/SolveBridgeClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Solve Bridge — Unlimited AI Coding Arena",
  description:
    "Solve unlimited coding programs in Python, JavaScript, TypeScript, Java, C, C++, Go, Rust, and SQL with AI level classification and profile points.",
  alternates: { canonical: "/solve-bridge" },
};

export default async function SolveBridgePage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <SolveBridgeClient
        isSignedIn={Boolean(profile)}
        initialSolvePoints={profile?.solve_points ?? 0}
        initialSolveCompleted={profile?.solve_completed ?? 0}
        initialSolveStreak={profile?.solve_streak ?? 0}
        initialQuizPoints={profile?.quiz_points ?? 0}
        initialDebugPoints={profile?.debug_points ?? 0}
      />
      <Footer />
    </AppShell>
  );
}
