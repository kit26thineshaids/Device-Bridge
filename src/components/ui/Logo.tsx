import React from "react";
import Image from "next/image";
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
      <div className="relative flex h-10 w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sky-400/40 bg-[#05080d] shadow-[0_0_16px_-4px_rgba(14,165,233,0.55)]">
        <Image
          src="/logo.png"
          alt="Device Bridge — Connect, Manage, Empower"
          width={1536}
          height={1024}
          priority
          className="h-full w-full object-cover"
        />
      </div>
      {showText && (
        <div className="leading-tight">
          <span className="block font-sans text-sm font-extrabold tracking-wide text-foreground sm:text-base">
            DEVICE <span className="text-sky-400">BRIDGE</span>
          </span>
          <span className="block text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">
            Connect &bull; Manage &bull; Empower
          </span>
        </div>
      )}
    </div>
  );
}
