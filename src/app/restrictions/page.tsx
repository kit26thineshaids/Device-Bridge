import type { Metadata } from "next";
import React from "react";
import { Ban, Bot, Scale, ShieldAlert } from "lucide-react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { RestrictionsAppealClient } from "@/components/features/RestrictionsAppealClient";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Safety, Restrictions & Appeals",
  description:
    "Platform safety rules, prohibited content policy, AI moderation pipeline, penalty ladder, and appeal process for Device Bridge Platform.",
  alternates: { canonical: "/restrictions" },
};

export default async function RestrictionsPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  const prohibited = [
    "Adult, sexually explicit, or NSFW imagery or text",
    "Stolen devices, MDM/iCloud/BIOS-locked hardware, or counterfeit electronics",
    "Charging rental fees, deposits, wire transfers, or off-platform payments",
    "Non-laptop uploads (unrelated photos, spam links, advertisements)",
    "Illegal content, malware/cracked tools, harassment, or impersonation",
  ];

  const ladder = [
    {
      level: "Low Severity",
      action: "Account Warning",
      detail:
        "Submission is blocked from publishing; warning count increments. Three warnings escalate to a temporary restriction.",
      badge: "amber" as const,
    },
    {
      level: "Medium Severity",
      action: "Temporary Restriction (7 Days)",
      detail:
        "Write actions (new listings, requests, uploads, messages) are locked by server guards and Postgres RLS; appeal remains open.",
      badge: "purple" as const,
    },
    {
      level: "High / Critical Severity",
      action: "Suspension / Permanent Block",
      detail:
        "Immediate suspension pending Admin review. Confirmed serious or repeated violations result in permanent block.",
      badge: "red" as const,
    },
  ];

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Badge variant="red">Trust &amp; Safety Governance</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          Safety Rules, AI Moderation &amp; Restrictions
        </h1>
        <p className="mt-3 text-base text-muted">
          Device Bridge enforces strict server-side moderation and database-level access controls to
          keep students, donors, and faculty safe.
        </p>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Card>
            <div className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
              <Ban className="h-5 w-5 text-rose-600" />
              Prohibited Content &amp; Behavior
            </div>
            <ul className="space-y-2.5 text-sm text-muted">
              {prohibited.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="mb-3 flex items-center gap-2 text-base font-bold text-foreground">
              <Bot className="h-5 w-5 text-brand-600" />
              How Server-Side Monitoring Works
            </div>
            <p className="text-sm leading-relaxed text-muted">
              Every listing title, description, uploaded image, borrow request, report, appeal, and
              AI chat message is intercepted in server-side route handlers and screened by Google
              Gemini before reaching Postgres or Storage. Flagged submissions are blocked
              immediately, logged to <code className="font-mono text-xs">moderation_logs</code>,
              and routed to the Admin Moderation Queue.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-surface-elevated p-3 text-xs text-foreground">
              <ShieldAlert className="h-4 w-4 shrink-0 text-accent-600" />
              <span>
                Note: Private handover chat messages use client-side Web Crypto E2EE and are only
                readable by the approved student &amp; donor.
              </span>
            </div>
          </Card>
        </div>

        <Card className="mt-6">
          <div className="mb-4 flex items-center gap-2 text-base font-bold text-foreground">
            <Scale className="h-5 w-5 text-accent-600" />
            Automated Penalty Ladder
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {ladder.map((step) => (
              <div
                key={step.level}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <Badge variant={step.badge}>{step.level}</Badge>
                <h3 className="mt-2 text-sm font-bold text-foreground">{step.action}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.detail}</p>
              </div>
            ))}
          </div>
        </Card>

        <div className="mt-8">
          <RestrictionsAppealClient profile={profile} />
        </div>
      </div>
      <Footer />
    </AppShell>
  );
}
