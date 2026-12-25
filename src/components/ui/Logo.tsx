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
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-950 via-sky-600 to-emerald-400 p-[1px] shadow-sm">
        <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-gradient-to-br from-sky-600 via-cyan-600 to-emerald-500 text-white">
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
          <span className="block text-sm font-extrabold tracking-tight text-foreground sm:text-base">
            DEVICE <span className="gradient-text">BRIDGE</span>
          </span>
          <span className="flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Access Network
          </span>
        </div>
      )}
    </div>
  );
}
