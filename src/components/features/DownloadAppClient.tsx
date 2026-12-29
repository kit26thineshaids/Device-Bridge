"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe2,
  Laptop,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const APK_DIRECT_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/latest/download/DeviceBridge.apk";
const RELEASES_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/latest";

export function DownloadAppClient() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setInstalled(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handlePwaInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === "accepted") {
      setDeferredPrompt(null);
      setInstalled(true);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="computer-grid relative mb-10 overflow-hidden rounded-3xl border border-brand-500/30 bg-surface/90 p-7 shadow-glow sm:p-10">
        <div className="flex flex-col items-start gap-7 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <Badge
              variant="green"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <Globe2 className="h-3.5 w-3.5" /> Global Release &bull; Free Worldwide
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Download <span className="gradient-text">Device Bridge App</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Install Device Bridge directly on <strong>Android (APK)</strong>,{" "}
              <strong>iPhone / iPad</strong>, or <strong>Windows / macOS</strong>.
              Always up-to-date with the Laptop Marketplace, Solve Bridge, Debug Today,
              Quiz Today, Laptop Today, Bio Today, and Bio Debug Lab.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a href={APK_DIRECT_URL} rel="noopener noreferrer">
                <Button size="lg" leftIcon={<Download className="h-4 w-4" />}>
                  Download Android APK
                </Button>
              </a>
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
                <Button
                  size="lg"
                  variant="outline"
                  rightIcon={<ExternalLink className="h-4 w-4" />}
                >
                  All Releases (GitHub)
                </Button>
              </a>
              {deferredPrompt && !installed && (
                <Button
                  size="lg"
                  variant="purple"
                  leftIcon={<Smartphone className="h-4 w-4" />}
                  onClick={() => void handlePwaInstall()}
                >
                  Install Web App
                </Button>
              )}
            </div>
          </div>

          <div className="shrink-0 overflow-hidden rounded-2xl border border-brand-500/40 bg-[#05080d] p-1 shadow-glow">
            <Image
              src="/logo.png"
              alt="Device Bridge App Logo"
              width={220}
              height={147}
              priority
              className="h-auto w-48 rounded-xl object-contain sm:w-56"
            />
          </div>
        </div>
      </div>

      {/* Platform Install Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        <Card className="space-y-3 p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-950/70 text-brand-400">
            <Smartphone className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Android (APK)</h2>
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            <li>Tap <strong>Download Android APK</strong> above.</li>
            <li>Open <code className="text-foreground">DeviceBridge.apk</code> from your downloads.</li>
            <li>Allow <strong>Install from unknown sources</strong> if prompted.</li>
            <li>Tap <strong>Install</strong> &amp; launch Device Bridge.</li>
          </ol>
          <a href={APK_DIRECT_URL} className="inline-flex items-center gap-1 pt-2 text-xs font-semibold text-brand-400 hover:underline">
            Direct APK Link <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </Card>

        <Card className="space-y-3 p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-950/70 text-accent-400">
            <Globe2 className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-foreground">iPhone &amp; iPad</h2>
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            <li>Open <strong>device-bridge-tau.vercel.app</strong> in Safari.</li>
            <li>Tap the <strong>Share</strong> button at the bottom.</li>
            <li>Choose <strong>Add to Home Screen</strong>.</li>
            <li>Launch Device Bridge full-screen like a native app.</li>
          </ol>
          <Link href="/" className="inline-flex items-center gap-1 pt-2 text-xs font-semibold text-accent-400 hover:underline">
            Open Web App <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>

        <Card className="space-y-3 p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-950/70 text-emerald-400">
            <Laptop className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Windows &amp; macOS</h2>
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            <li>Open Device Bridge in Chrome or Microsoft Edge.</li>
            <li>Click the <strong>Install</strong> icon inside the address bar.</li>
            <li>Pin Device Bridge to your Taskbar or Dock.</li>
            <li>Works with quick shortcuts &amp; offline reconnect screen.</li>
          </ol>
          {installed && (
            <p className="inline-flex items-center gap-1 pt-2 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" /> App Installed!
            </p>
          )}
        </Card>
      </div>

      {/* Transparency & Security Notice */}
      <Card className="mt-6 flex flex-col gap-3 border-brand-500/25 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" />
          <div className="text-xs leading-relaxed text-muted">
            <strong className="text-foreground">Open-Source Cloud Build:</strong>{" "}
            The Android APK (<code className="text-foreground">com.devicebridge.app</code>) is
            compiled directly from our public GitHub repository via GitHub Actions using
            Capacitor 7 + Android SDK and signed with a debug keystore for direct global
            sideloading. For Google Play Store distribution, generate a signed release{" "}
            <code className="text-foreground">.aab</code> using PWABuilder or Android Studio.
          </div>
        </div>
        <a
          href="https://github.com/kit26thineshaids/Device-Bridge/actions"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0"
        >
          <Button size="sm" variant="outline" rightIcon={<ExternalLink className="h-3.5 w-3.5" />}>
            View Build Status
          </Button>
        </a>
      </Card>
    </div>
  );
}
