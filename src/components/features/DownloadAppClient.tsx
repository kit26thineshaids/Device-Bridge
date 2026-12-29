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
  Monitor,
  ShieldCheck,
  Smartphone,
  Terminal,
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
const WIN_SETUP_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/download/desktop-latest/DeviceBridge-Windows-Setup.exe";
const WIN_PORTABLE_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/download/desktop-latest/DeviceBridge-Windows-Portable.exe";
const MAC_DMG_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/download/desktop-latest/DeviceBridge-macOS.dmg";
const LINUX_APPIMAGE_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases/download/desktop-latest/DeviceBridge-Linux.AppImage";
const RELEASES_URL =
  "https://github.com/kit26thineshaids/Device-Bridge/releases";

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
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Hero */}
      <div className="computer-grid relative mb-10 overflow-hidden rounded-3xl border border-brand-500/30 bg-surface/90 p-7 shadow-glow sm:p-10">
        <div className="flex flex-col items-start gap-7 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <Badge
              variant="green"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <Globe2 className="h-3.5 w-3.5" /> Mobile &amp; PC &bull; Free Worldwide
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Download <span className="gradient-text">Device Bridge App</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted sm:text-base">
              Run Device Bridge natively on <strong>Windows PC</strong>,{" "}
              <strong>macOS</strong>, <strong>Linux</strong>,{" "}
              <strong>Android (APK)</strong>, and <strong>iPhone / iPad</strong>.
              Synced live with every laptop listing, coding arena, AI news feed, and
              bio lab tool.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <a href={WIN_SETUP_URL} rel="noopener noreferrer">
                <Button size="lg" leftIcon={<Monitor className="h-4 w-4" />}>
                  Download for Windows (.exe)
                </Button>
              </a>
              <a href={APK_DIRECT_URL} rel="noopener noreferrer">
                <Button
                  size="lg"
                  variant="purple"
                  leftIcon={<Download className="h-4 w-4" />}
                >
                  Download Android APK
                </Button>
              </a>
              {deferredPrompt && !installed && (
                <Button
                  size="lg"
                  variant="secondary"
                  leftIcon={<Laptop className="h-4 w-4" />}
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

      {/* Desktop PC Apps */}
      <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-foreground">
        <Monitor className="h-5 w-5 text-brand-400" />
        Desktop PC Apps (Windows, macOS &amp; Linux)
      </h2>
      <div className="mb-10 grid gap-5 md:grid-cols-3">
        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-950/70 text-brand-400">
                <Monitor className="h-5 w-5" />
              </div>
              <Badge variant="green" className="font-mono text-[10px]">
                Win 10 / 11
              </Badge>
            </div>
            <h3 className="text-lg font-bold text-foreground">Windows PC</h3>
            <p className="text-xs leading-relaxed text-muted">
              Full native installer with Start Menu shortcut, or zero-install Portable
              executable.
            </p>
          </div>
          <div className="space-y-2">
            <a href={WIN_SETUP_URL} className="block">
              <Button size="sm" className="w-full" leftIcon={<Download className="h-3.5 w-3.5" />}>
                Setup Installer (.exe)
              </Button>
            </a>
            <a href={WIN_PORTABLE_URL} className="block">
              <Button size="sm" variant="outline" className="w-full">
                Portable Version (.exe)
              </Button>
            </a>
          </div>
        </Card>

        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-950/70 text-accent-400">
                <Laptop className="h-5 w-5" />
              </div>
              <Badge variant="blue" className="font-mono text-[10px]">
                macOS
              </Badge>
            </div>
            <h3 className="text-lg font-bold text-foreground">Apple Mac</h3>
            <p className="text-xs leading-relaxed text-muted">
              Drag into Applications. On first launch, right-click →{" "}
              <strong>Open</strong> if Gatekeeper asks.
            </p>
          </div>
          <a href={MAC_DMG_URL} className="block">
            <Button size="sm" className="w-full" leftIcon={<Download className="h-3.5 w-3.5" />}>
              Download macOS (.dmg)
            </Button>
          </a>
        </Card>

        <Card className="flex flex-col justify-between space-y-4 p-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-950/70 text-emerald-400">
                <Terminal className="h-5 w-5" />
              </div>
              <Badge variant="purple" className="font-mono text-[10px]">
                Linux x64
              </Badge>
            </div>
            <h3 className="text-lg font-bold text-foreground">Linux AppImage</h3>
            <p className="text-xs leading-relaxed text-muted">
              Works on Ubuntu, Fedora, Debian, and Arch. Run{" "}
              <code className="text-foreground">chmod +x</code> and launch directly.
            </p>
          </div>
          <a href={LINUX_APPIMAGE_URL} className="block">
            <Button size="sm" className="w-full" leftIcon={<Download className="h-3.5 w-3.5" />}>
              Download Linux (.AppImage)
            </Button>
          </a>
        </Card>
      </div>

      {/* Mobile & Browser Apps */}
      <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-foreground">
        <Smartphone className="h-5 w-5 text-accent-400" />
        Mobile &amp; Instant Web App
      </h2>
      <div className="grid gap-5 md:grid-cols-3">
        <Card className="space-y-3 p-6">
          <h3 className="text-base font-bold text-foreground">Android (APK v1.1)</h3>
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            <li>Tap <strong>Download Android APK</strong>.</li>
            <li>Open <code className="text-foreground">DeviceBridge.apk</code>.</li>
            <li>Allow <strong>Install from unknown sources</strong>.</li>
            <li>Tap <strong>Install</strong> &amp; launch.</li>
          </ol>
          <a
            href={APK_DIRECT_URL}
            className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-brand-400 hover:underline"
          >
            Direct APK Download <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </Card>

        <Card className="space-y-3 p-6">
          <h3 className="text-base font-bold text-foreground">iPhone &amp; iPad</h3>
          <ol className="list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-muted">
            <li>Open <strong>device-bridge-tau.vercel.app</strong> in Safari.</li>
            <li>Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</li>
            <li>Launch full-screen with your custom logo icon.</li>
          </ol>
          <Link
            href="/"
            className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-accent-400 hover:underline"
          >
            Open Web App <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>

        <Card className="space-y-3 p-6">
          <h3 className="text-base font-bold text-foreground">Browser PWA (Zero Download)</h3>
          <p className="text-xs leading-relaxed text-muted">
            Prefer zero installer? Click the <strong>Install</strong> icon in Chrome or
            Edge address bar to pin Device Bridge to your PC Taskbar or Dock.
          </p>
          {installed ? (
            <p className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" /> App Installed!
            </p>
          ) : (
            <a
              href={RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-brand-400 hover:underline"
            >
              All GitHub Releases <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </Card>
      </div>

      {/* Transparency & Security Notice */}
      <Card className="mt-6 flex flex-col gap-3 border-brand-500/25 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" />
          <div className="text-xs leading-relaxed text-muted">
            <strong className="text-foreground">Open-Source Cloud Builds:</strong>{" "}
            Desktop apps are built with <strong>Electron 33</strong> (sandbox &amp;
            contextIsolation enabled) and the Android APK with <strong>Capacitor 7</strong>{" "}
            directly from our public GitHub repository. Unsigned installers may trigger
            Windows SmartScreen (<em>More info → Run anyway</em>) or macOS Gatekeeper
            (<em>Right-click → Open</em>).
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
