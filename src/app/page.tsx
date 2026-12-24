import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Globe2,
  GraduationCap,
  HeartHandshake,
  Laptop,
  Lock,
  Monitor,
  Recycle,
  Scale,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { getPlatformStats, listMarketplaceLaptops } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ profile, isDemoMode }, stats, featured] = await Promise.all([
    getCurrentSessionProfile(),
    getPlatformStats(),
    listMarketplaceLaptops(),
  ]);

  const statItems = [
    {
      label: "Students Supported",
      value: stats.studentsSupported,
      icon: <GraduationCap className="h-5 w-5 text-brand-600" />,
    },
    {
      label: "Laptops Available",
      value: stats.laptopsAvailable,
      icon: <Laptop className="h-5 w-5 text-accent-600" />,
    },
    {
      label: "Laptops Donated",
      value: stats.laptopsDonated,
      icon: <HeartHandshake className="h-5 w-5 text-brand-500" />,
    },
    {
      label: "Successful Returns",
      value: stats.successfulReturns,
      icon: <Recycle className="h-5 w-5 text-emerald-600" />,
    },
  ];

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      {/* Hero */}
      <section className="computer-grid relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-brand-50/70 via-background/80 to-background/80 dark:border-slate-800 dark:from-brand-950/50">
        <div className="live-orb-a pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-500/15 blur-3xl dark:bg-brand-500/20" />
        <div className="live-orb-b pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-accent-500/15 blur-3xl dark:bg-accent-400/20" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="blue" className="mb-4 px-3 py-1 font-mono text-[11px] uppercase tracking-wider">
                <Monitor className="h-3.5 w-3.5" /> SDG 10 &amp; SDG 12 &bull; Computer Access Network
              </Badge>
              <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Bridging the Laptop Access Gap for{" "}
                <span className="gradient-text">Every Student</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                Device Bridge Platform connects financially struggling college students with seniors,
                faculty, alumni, and IT partners who want to lend or donate unused laptops—zero fees,
                AI-moderated trust &amp; safety, and end-to-end encrypted handover coordination.
              </p>

              <div className="mt-8 flex flex-wrap gap-3.5">
                <Link href="/marketplace">
                  <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Get a Laptop
                  </Button>
                </Link>
                <Link href="/auth/donor">
                  <Button
                    size="lg"
                    variant="purple"
                    leftIcon={<HeartHandshake className="h-4 w-4" />}
                  >
                    Donate a Laptop
                  </Button>
                </Link>
                <Link href="/about">
                  <Button size="lg" variant="outline">
                    How It Works
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-5 text-xs font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Row-Level Security &amp; Verified Roles
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-brand-600" />
                  Web Crypto E2EE Handover Chat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Cpu className="h-4 w-4 text-accent-600" />
                  Gemini AI Moderation &amp; Matching
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card padding="none" className="relative overflow-hidden border-brand-200/80 bg-surface/95 shadow-glow dark:border-brand-800/70">
                <div className="live-scanline pointer-events-none absolute inset-x-0 top-0 h-20" />
                <div className="relative flex items-center justify-between border-b border-slate-200 bg-surface-elevated px-4 py-2.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-400/90" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/90" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/90" />
                    <span className="ml-2 inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-muted">
                      <Terminal className="h-3 w-3 text-brand-500" />
                      hardware-catalog --live
                    </span>
                  </div>
                  <Badge variant="green" className="font-mono text-[10px]">
                    <span className="relative mr-1 flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    {stats.laptopsAvailable} ONLINE
                  </Badge>
                </div>

                <div className="p-5">
                  <div className="space-y-3">
                    {featured.length > 0 ? (
                      featured.slice(0, 3).map((item) => (
                        <Link
                          key={item.id}
                          href={`/marketplace/${item.id}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3 transition-colors hover:border-brand-400 hover:bg-surface-elevated dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {item.brand} {item.model}
                            </p>
                            <p className="truncate font-mono text-[11px] text-muted">
                              {item.processor} &bull; {item.ram_gb}GB &bull; {item.storage_gb}GB{" "}
                              {item.storage_type}
                            </p>
                          </div>
                          <Badge variant={item.listing_type === "donation" ? "purple" : "blue"}>
                            {item.listing_type === "donation" ? "Donation" : "Lending"}
                          </Badge>
                        </Link>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-surface-elevated/60 p-4 font-mono text-xs text-muted dark:border-slate-700">
                        <p className="text-brand-600 dark:text-brand-400">
                          $ status --inventory<span className="live-cursor" />
                        </p>
                        <p className="mt-1">Ready for verified donor &amp; faculty laptop listings.</p>
                        <p className="mt-1 text-emerald-600 dark:text-emerald-400">
                          security: RLS + E2EE + AI_MODERATION [ACTIVE]
                        </p>
                      </div>
                    )}
                  </div>
                  <Link href="/marketplace" className="mt-4 block">
                    <Button variant="secondary" className="w-full" rightIcon={<ArrowRight className="h-4 w-4" />}>
                      Explore Full Marketplace
                    </Button>
                  </Link>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Live DB Statistics */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statItems.map((s) => (
            <Card key={s.label} hoverable className="flex items-center gap-4 p-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-surface-elevated">
                {s.icon}
              </div>
              <div>
                <p className="text-2xl font-extrabold text-foreground">{s.value}</p>
                <p className="text-xs font-medium text-muted">{s.label}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Mission & SDG 10 / SDG 12 */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-2xl">
          <Badge variant="blue">Our Mission</Badge>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
            Digital Equity Meets Circular Computing
          </h2>
          <p className="mt-2 text-muted">
            No student should fall behind in programming, data science, or online coursework because
            they lack a reliable computer—while working laptops sit unused in closets and IT closets.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-brand-200/80 bg-gradient-to-br from-brand-50/70 to-surface p-7 dark:border-brand-900 dark:from-brand-950/30">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white">
              <Scale className="h-6 w-6" />
            </div>
            <Badge variant="blue">UN SDG 10</Badge>
            <h3 className="mt-2 text-xl font-bold text-foreground">
              Reduced Inequalities
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Removes financial barriers to technical education by matching verified students with
              zero-cost semester loans and permanent donations—paired with AI-assisted spec matching
              for their exact academic branch.
            </p>
          </Card>

          <Card className="border-accent-200/80 bg-gradient-to-br from-accent-50/70 to-surface p-7 dark:border-accent-900 dark:from-accent-950/30">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-600 text-white">
              <Globe2 className="h-6 w-6" />
            </div>
            <Badge variant="purple">UN SDG 12</Badge>
            <h3 className="mt-2 text-xl font-bold text-foreground">
              Responsible Consumption and Production
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Extends the productive lifecycle of alumni, faculty, and corporate laptops, cutting
              campus e-waste through structured lending cycles, return countdowns, and audit logs.
            </p>
          </Card>
        </div>
      </section>

      <Footer />
    </AppShell>
  );
}
