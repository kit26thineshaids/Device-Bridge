"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface SidebarItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export interface SidebarProps {
  title: string;
  subtitle?: string;
  items: SidebarItem[];
  footer?: React.ReactNode;
}

export function Sidebar({ title, subtitle, items, footer }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="flex w-full flex-col rounded-2xl border border-slate-200 bg-surface p-4 shadow-sm dark:border-slate-800 lg:sticky lg:top-24 lg:w-64 lg:shrink-0">
      <div className="mb-4 border-b border-slate-200 pb-3 dark:border-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
          {subtitle ?? "Workspace"}
        </p>
        <h2 className="mt-0.5 text-base font-bold text-foreground">{title}</h2>
      </div>
      <nav className="flex flex-row gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex shrink-0 items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-muted hover:bg-surface-elevated hover:text-foreground"
              )}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && Number(item.badge) > 0 && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-accent-100 text-accent-700 dark:bg-accent-950 dark:text-accent-300"
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      {footer && (
        <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          {footer}
        </div>
      )}
    </aside>
  );
}
