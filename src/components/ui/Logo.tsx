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
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 40 40"
          fill="none"
          className="h-9 w-9 drop-shadow-[0_0_8px_rgba(0,255,136,0.55)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="db-hex-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00ff88" />
              <stop offset="55%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
          {/* Cyber Hexagon Shield */}
          <path
            d="M20 2.5L35 11.2V28.8L20 37.5L5 28.8V11.2L20 2.5Z"
            fill="#020805"
            stroke="url(#db-hex-grad)"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Inner Circuit Trace */}
          <path
            d="M20 6.5L31.5 13.1V26.9L20 33.5L8.5 26.9V13.1L20 6.5Z"
            stroke="#00ff88"
            strokeOpacity="0.25"
            strokeWidth="1"
          />
          {/* Terminal Chevron + Prompt Underscore */}
          <path
            d="M13 15L19.5 20L13 25"
            stroke="#00ff88"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21.5 25H27.5"
            stroke="#22d3ee"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Corner Data Node */}
          <circle cx="20" cy="2.5" r="1.8" fill="#00ff88" />
        </svg>
      </div>
      {showText && (
        <div className="leading-tight">
          <span className="block font-mono text-sm font-black tracking-wider text-foreground sm:text-base">
            DEVICE<span className="gradient-text">BRIDGE</span>
          </span>
          <span className="flex items-center gap-1 font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-brand-600 dark:text-[#00ff88]/80">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#00ff88] shadow-[0_0_6px_#00ff88]" />
            &gt;_ cyber_access
          </span>
        </div>
      )}
    </div>
  );
}
