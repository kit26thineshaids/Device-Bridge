import React from "react";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  showText = true,
}: {
  className?: string;
  showText?: boolean;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#00ff88] via-emerald-500 to-cyan-400 p-[1.5px] shadow-[0_0_16px_-4px_rgba(0,255,136,0.65)]">
        <div className="flex h-full w-full items-center justify-center rounded-[10.5px] bg-[#020805] text-[#00ff88]">
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="h-5 w-5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* Elevated Bridge Arch connecting two nodes */}
            <path d="M5 21C7.5 11 24.5 11 27 21" />
            {/* Base Deck */}
            <path d="M3.5 21h25" />
            {/* Central digital pillar */}
            <path d="M16 12.5v8.5" strokeWidth="2" />
            {/* Donor & Student Nodes */}
            <circle cx="6.5" cy="21" r="2.2" fill="currentColor" stroke="none" />
            <circle cx="25.5" cy="21" r="2.2" fill="currentColor" stroke="none" />
            {/* Top Spark Node */}
            <circle cx="16" cy="9" r="1.9" fill="currentColor" stroke="none" />
          </svg>
        </div>
      </div>
      {showText && (
        <div className="leading-tight">
          <span className="block font-mono text-sm font-extrabold tracking-tight text-foreground sm:text-base">
            DEVICE_<span className="gradient-text">BRIDGE</span>
          </span>
          <span className="flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-brand-600 dark:text-[#00ff88]/80">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#00ff88] shadow-[0_0_6px_#00ff88]" />
            root@access-net
          </span>
        </div>
      )}
    </div>
  );
}
