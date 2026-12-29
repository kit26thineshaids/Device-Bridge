"use client";

import React, { useEffect, useState } from "react";
import { Download, Share2, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "dbp-pwa-dismissed-v1";

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Never show PWA install prompt or register extra SW inside native Capacitor APK
    const win = window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean };
    };
    const isCapacitorNative = Boolean(win.Capacitor?.isNativePlatform?.());
    if (isCapacitorNative) {
      setIsStandalone(true);
      return;
    }

    // Register service worker safely
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("Service worker registration skipped:", err);
      });
    }

    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);
    if (standalone) return;

    const alreadyDismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
    setDismissed(alreadyDismissed);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isStandalone || dismissed || (!deferredPrompt && !isIos)) {
    return null;
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setIsStandalone(true);
      }
      return;
    }
    if (isIos) {
      setShowIosTip((prev) => !prev);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  return (
    <div className="fixed bottom-20 left-4 right-4 z-40 sm:bottom-5 sm:left-5 sm:right-auto sm:max-w-xs">
      <div className="rounded-2xl border border-brand-500/40 bg-surface/95 p-3.5 shadow-glow backdrop-blur-md">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-950/70 text-brand-400">
              <Smartphone className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">
                Install Device Bridge App
              </p>
              <p className="mt-0.5 text-[11px] text-muted">
                Launch faster from your home screen with offline support.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="rounded-lg p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {showIosTip ? (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-border bg-surface-elevated p-2.5 text-[11px] text-foreground">
            <Share2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-400" />
            <span>
              In Safari, tap <strong>Share</strong> →{" "}
              <strong>Add to Home Screen</strong> to install Device Bridge.
            </span>
          </div>
        ) : (
          <Button
            size="sm"
            variant="primary"
            className="mt-3 w-full"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => void handleInstall()}
          >
            {deferredPrompt ? "Install App" : "How to Install on iPhone"}
          </Button>
        )}
      </div>
    </div>
  );
}
