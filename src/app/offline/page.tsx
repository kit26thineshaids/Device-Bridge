"use client";

import React from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Logo } from "@/components/ui/Logo";

export default function OfflinePage() {
  return (
    <div className="computer-grid flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md space-y-5 p-8 text-center">
        <div className="flex justify-center">
          <Logo />
        </div>
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-950/60 text-brand-400">
          <WifiOff className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-xl font-extrabold text-foreground">
            You&apos;re Currently Offline
          </h1>
          <p className="mt-2 text-sm text-muted">
            Device Bridge couldn&apos;t reach the network. Check your Wi-Fi or mobile
            data and try again.
          </p>
        </div>
        <Button
          variant="primary"
          className="w-full"
          leftIcon={<RefreshCw className="h-4 w-4" />}
          onClick={() => window.location.reload()}
        >
          Reconnect &amp; Reload
        </Button>
      </Card>
    </div>
  );
}
