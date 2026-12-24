import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { QuizTodayClient } from "@/components/features/QuizTodayClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Quiz Today — Earn Profile Points",
  description:
    "Test your knowledge across 100,000+ computer hardware, coding, networking, security, AI, and sustainability quiz questions and earn profile points.",
  alternates: { canonical: "/quiz-today" },
};

export default async function QuizTodayPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <QuizTodayClient
        isSignedIn={Boolean(profile)}
        initialPoints={profile?.quiz_points ?? 0}
        initialWins={profile?.quiz_wins ?? 0}
        initialStreak={profile?.quiz_streak ?? 0}
      />
      <Footer />
    </AppShell>
  );
}
