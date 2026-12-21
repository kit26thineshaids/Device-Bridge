import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { CheckCircle2, Cpu, Lock, ShieldCheck, Users } from "lucide-react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn how Device Bridge Platform connects college students with free laptops through donors, faculty, and IT partners with RLS security, AI moderation, and end-to-end encryption.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  const pillars = [
    {
      title: "Role-Verified Access & RLS",
      description:
        "Separate portals for Students, Donors, Faculty/Seniors, and Admins with Postgres Row-Level Security enforcing strict row ownership.",
      icon: <Users className="h-5 w-5 text-brand-600" />,
    },
    {
      title: "End-to-End Encrypted Handover",
      description:
        "Private pickup details and phone numbers are encrypted client-side via Web Crypto ECDH (P-256) + AES-GCM before hitting the database.",
      icon: <Lock className="h-5 w-5 text-accent-600" />,
    },
    {
      title: "Server-Side AI Moderation",
      description:
        "Google Gemini evaluates every listing text, uploaded laptop photo, request, report, and appeal server-side before publishing.",
      icon: <Cpu className="h-5 w-5 text-indigo-600" />,
    },
    {
      title: "Audited Lending Lifecycle",
      description:
        "Database triggers enforce legal status transitions (pending → approved → handed over → return pending → returned) and immutable history logs.",
      icon: <ShieldCheck className="h-5 w-5 text-emerald-600" />,
    },
  ];

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <Badge variant="purple">DEVICE BRIDGE TEAM</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
          About Device Bridge Platform
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted">
          Device Bridge Platform was engineered by the Device Bridge Team to eliminate hardware
          inequity on campus while keeping usable laptops out of landfills. Every workflow—from
          AI-checked listings to encrypted student-donor handover chat—is built for real-world
          safety, accountability, and transparency.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {pillars.map((p) => (
            <Card key={p.title} hoverable>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated">
                {p.icon}
              </div>
              <h2 className="text-lg font-bold text-foreground">{p.title}</h2>
              <p className="mt-2 text-sm text-muted">{p.description}</p>
            </Card>
          ))}
        </div>

        <Card className="mt-10 border-brand-200 bg-brand-50/50 p-7 dark:border-brand-900 dark:bg-brand-950/30">
          <h2 className="text-xl font-bold text-foreground">How a Device Reaches a Student</h2>
          <ol className="mt-4 space-y-3 text-sm text-foreground">
            {[
              "A Donor, Alumni, IT Partner, or Faculty/Senior uploads laptop specs & photo (AI-moderated before publication).",
              "A Student browses the Marketplace or asks the AI Recommender for course-matched specs and submits a free borrow/claim request.",
              "The Donor reviews and approves the request; both parties coordinate pickup via E2EE Handover Chat.",
              "For lending devices, automated return countdowns and reminders keep schedules transparent until both parties confirm return.",
            ].map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/marketplace">
              <Button>Browse Marketplace</Button>
            </Link>
            <Link href="/restrictions">
              <Button variant="outline">Read Safety &amp; Restrictions Policy</Button>
            </Link>
          </div>
        </Card>
      </div>
      <Footer />
    </AppShell>
  );
}
