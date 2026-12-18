"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { useTheme } from "@/components/providers/ThemeProvider";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

export interface NavbarProps {
  profile?: Profile | null;
  isDemoMode?: boolean;
  notificationSlot?: React.ReactNode;
  onSignOut?: () => void;
}

export function Navbar({
  profile,
  isDemoMode = false,
  notificationSlot,
  onSignOut,
}: NavbarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { href: "/", label: "Home" },
    { href: "/marketplace", label: "Marketplace" },
    { href: "/about", label: "About" },
    { href: "/restrictions", label: "Safety & Rules" },
  ];

  const dashboardHref =
    profile?.role === "admin"
      ? "/admin"
      : profile?.role === "donor" || profile?.role === "faculty_senior"
        ? "/dashboard/donor"
        : "/dashboard/student";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-surface/85 backdrop-blur-md dark:border-slate-800/80">
      {isDemoMode && (
        <div className="bg-gradient-to-r from-brand-600 via-indigo-600 to-accent-600 px-4 py-1.5 text-center text-xs font-medium text-white">
          DEMO MODE ACTIVE — Running with local demo state &amp; mock Gemini moderation until Supabase &amp; Gemini API keys are configured in{" "}
          <code className="rounded bg-white/20 px-1.5 py-0.5 font-mono">.env.local</code>.
        </div>
      )}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="shrink-0">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300"
                      : "text-muted hover:bg-slate-100 hover:text-foreground dark:hover:bg-slate-800/70"
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-surface text-foreground transition-colors hover:bg-surface-elevated dark:border-slate-700"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-brand-600" />
            )}
          </button>

          {notificationSlot}

          {profile ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link href={dashboardHref}>
                <Button size="sm" variant="secondary" leftIcon={<UserCheck className="h-4 w-4" />}>
                  Dashboard
                </Button>
              </Link>
              <Link href="/profile">
                <Badge variant="purple" className="cursor-pointer py-1.5 px-3">
                  {profile.full_name.split(" ")[0]} ({profile.role})
                </Badge>
              </Link>
              {onSignOut && (
                <Button size="sm" variant="ghost" onClick={onSignOut}>
                  Sign out
                </Button>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/auth/student">
                <Button size="sm" variant="outline">
                  Sign in
                </Button>
              </Link>
              <Link href="/auth/donor">
                <Button size="sm" variant="purple" leftIcon={<ShieldCheck className="h-4 w-4" />}>
                  Donate / Lend
                </Button>
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-foreground md:hidden dark:border-slate-700"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-surface px-4 py-4 md:hidden dark:border-slate-800">
          <div className="flex flex-col gap-2">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2 text-sm font-medium text-foreground hover:bg-surface-elevated"
              >
                {link.label}
              </Link>
            ))}
            <hr className="my-2 border-slate-200 dark:border-slate-800" />
            {profile ? (
              <>
                <Link href={dashboardHref} onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" variant="primary">
                    Open Dashboard
                  </Button>
                </Link>
                <Link href="/profile" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" variant="outline">
                    Profile ({profile.role})
                  </Button>
                </Link>
                {onSignOut && (
                  <Button
                    className="w-full"
                    variant="ghost"
                    onClick={() => {
                      setMobileOpen(false);
                      onSignOut();
                    }}
                  >
                    Sign out
                  </Button>
                )}
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/auth/student" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" variant="outline">
                    Student Sign In
                  </Button>
                </Link>
                <Link href="/auth/donor" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" variant="purple">
                    Donor Sign In
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
