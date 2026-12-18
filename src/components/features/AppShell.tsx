"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/ui/Navbar";
import { NotificationBell } from "@/components/features/NotificationBell";
import { StudentChatbot } from "@/components/features/StudentChatbot";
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
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar
        profile={profile}
        isDemoMode={isDemoMode}
        onSignOut={profile ? handleSignOut : undefined}
        notificationSlot={
          <NotificationBell userId={profile?.id} isDemoMode={isDemoMode} />
        }
      />
      <div className="flex-1">{children}</div>
      {showChatbot && <StudentChatbot />}
    </div>
  );
}
