import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { DebugTodayClient } from "@/components/features/DebugTodayClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Debug Today — Unlimited Debugging & Profile Points",
  description:
    "Debug unlimited Python, JavaScript, C, Java, and SQL programs, fix real bugs, climb the leaderboard, and earn Device Bridge profile points.",
  alternates: { canonical: "/debug-today" },
};

export default async function DebugTodayPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <DebugTodayClient
        isSignedIn={Boolean(profile)}
        initialDebugPoints={profile?.debug_points ?? 0}
        initialDebugSolved={profile?.debug_solved ?? 0}
        initialDebugStreak={profile?.debug_streak ?? 0}
        initialQuizPoints={profile?.quiz_points ?? 0}
      />
      <Footer />
    </AppShell>
  );
}
