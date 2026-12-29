import React from "react";
import Link from "next/link";
import { Mail, MapPin, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/Logo";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-surface dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-md text-sm text-muted">
              Device Bridge Platform connects financially struggling college students with seniors,
              faculty, alumni, and IT companies ready to lend or donate unused laptops—advancing SDG 10 and SDG 12.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
              <ShieldCheck className="h-4 w-4" />
              Team: DEVICE BRIDGE TEAM
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>
                <Link href="/marketplace" className="hover:text-brand-600">
                  Laptop Marketplace
                </Link>
              </li>
              <li>
                <Link href="/download" className="hover:text-brand-600">
                  Download App (PC &amp; Android)
                </Link>
              </li>
              <li>
                <Link href="/laptop-today" className="hover:text-brand-600">
                  Laptop Today (AI News)
                </Link>
              </li>
              <li>
                <Link href="/bio-today" className="hover:text-brand-600">
                  Bio Today (Biology News)
                </Link>
              </li>
              <li>
                <Link href="/bio-debug" className="hover:text-brand-600">
                  Bio Debug (Lab Case Detective)
                </Link>
              </li>
              <li>
                <Link href="/quiz-today" className="hover:text-brand-600">
                  Quiz Today (Earn Points)
                </Link>
              </li>
              <li>
                <Link href="/debug-today" className="hover:text-brand-600">
                  Debug Today (Unlimited Bugs)
                </Link>
              </li>
              <li>
                <Link href="/solve-bridge" className="hover:text-brand-600">
                  Solve Bridge (AI Coding)
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-brand-600">
                  About &amp; Security
                </Link>
              </li>
              <li>
                <Link href="/security" className="hover:text-brand-600">
                  Security Center (E2EE Keys &amp; Vault)
                </Link>
              </li>
              <li>
                <Link href="/restrictions" className="hover:text-brand-600">
                  Safety, Restrictions &amp; Appeals
                </Link>
              </li>
              <li>
                <Link href="/auth/student" className="hover:text-brand-600">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link href="/auth/donor" className="hover:text-brand-600">
                  Donor &amp; Faculty Portals
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">Contact</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted">
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <a
                  href="mailto:devicebridgekit@gmail.com"
                  className="hover:text-brand-600"
                >
                  devicebridgekit@gmail.com
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" />
                <span>Innovation Block, Main Campus</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-muted sm:flex-row dark:border-slate-800">
          <p>&copy; {new Date().getFullYear()} Device Bridge Team. All rights reserved.</p>
          <p>Zero-Fee Educational Equity &bull; SDG 10 &amp; SDG 12 &bull; AI-Moderated &amp; E2EE</p>
        </div>
      </div>
    </footer>
  );
}
