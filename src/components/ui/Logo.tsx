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
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl gradient-brand text-white shadow-sm">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M2 20h20" />
          <path d="M8 10h8" />
          <path d="M12 7v6" />
        </svg>
      </div>
      {showText && (
        <div className="leading-tight">
          <span className="block text-sm font-bold tracking-tight text-foreground sm:text-base">
            DEVICE BRIDGE
          </span>
          <span className="block text-[10px] font-semibold uppercase tracking-widest text-brand-600 dark:text-brand-400">
            CSE &amp; AIDS
          </span>
        </div>
      )}
    </div>
  );
}
