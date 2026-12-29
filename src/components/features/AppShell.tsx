"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/ui/Navbar";
import { LiveBackground } from "@/components/ui/LiveBackground";
import { LiveSystemTicker } from "@/components/ui/LiveSystemTicker";
import { NotificationBell } from "@/components/features/NotificationBell";
import { StudentChatbot } from "@/components/features/StudentChatbot";
import { PwaInstallPrompt } from "@/components/features/PwaInstallPrompt";
import type { Profile } from "@/types/database";

export function AppShell({
  profile,
  isDemoMode,
  showChatbot = true,
  children,
}: {
  profile: Profile | null;
  isDemoMode: boolean;
  showChatbot?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      <LiveBackground />
      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          profile={profile}
          isDemoMode={isDemoMode}
          onSignOut={profile ? handleSignOut : undefined}
          notificationSlot={
            <NotificationBell userId={profile?.id} isDemoMode={isDemoMode} />
          }
        />
        <LiveSystemTicker />
        <div className="flex-1">{children}</div>
      </div>
      <PwaInstallPrompt />
      {showChatbot && <StudentChatbot />}
    </div>
  );
}
