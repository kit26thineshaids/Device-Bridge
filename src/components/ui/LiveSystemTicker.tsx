"use client";

import React from "react";
import Link from "next/link";
import {
  BrainCircuit,
  Bug,
  Dna,
  Laptop,
  Lock,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";

const TICKER_ITEMS = [
  { href: "/marketplace", label: "Zero-Fee Laptop Lending & Donations", icon: Laptop },
  { href: "/download", label: "Download App: Windows PC, Mac, Linux & Android APK", icon: Sparkles },
  { href: "/laptop-today", label: "Laptop Today: Daily AI Tech News", icon: Newspaper },
  { href: "/bio-today", label: "Bio Today: Daily Genetics, Biotech & Medical News", icon: Dna },
  { href: "/bio-debug", label: "Bio Debug: PCR, Punnett, Enzyme & Clinical Lab Cases", icon: Bug },
  { href: "/quiz-today", label: "Quiz Today: 100,000+ Questions & Points", icon: Trophy },
  { href: "/debug-today", label: "Debug Today: Live JS Worker + Python WASM", icon: Bug },
  { href: "/solve-bridge", label: "Solve Bridge: 9 Languages AI Coding Arena", icon: BrainCircuit },
  { href: "/security", label: "Security Center: E2EE Key Manager, Safety Numbers & AES-256 Vault", icon: Lock },
  { href: "/restrictions", label: "18+ AI Safety Bot & E2EE Handover Chat", icon: ShieldCheck },
  { href: "/about", label: "Web Crypto ECDH P-256 + AES-GCM Security", icon: Lock },
  { href: "/profile", label: "Earn Combined Profile Points & Climb Leaderboards", icon: Sparkles },
];

export function LiveSystemTicker() {
  const loop = [...TICKER_ITEMS, ...TICKER_ITEMS];
  return (
    <div className="live-ticker relative z-30 overflow-hidden border-b border-brand-500/30 bg-[#020805]/90 text-[11px] font-mono text-[#00ff88] backdrop-blur-sm dark:border-[#00ff88]/25">
      <div className="live-ticker-track items-center py-1.5">
        {loop.map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={`${item.href}-${idx}`}
              href={item.href}
              className="mx-5 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap transition-opacity hover:opacity-75"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#00ff88] shadow-[0_0_8px_#00ff88]" />
              <Icon className="h-3 w-3 text-[#00ff88]" />
              <span>&gt; {item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
