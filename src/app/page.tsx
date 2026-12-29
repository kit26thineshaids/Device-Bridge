import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Beaker,
  BrainCircuit,
  Bug,
  Clock,
  Cpu,
  Dna,
  GraduationCap,
  HeartHandshake,
  Laptop,
  Lock,
  Monitor,
  Newspaper,
  Recycle,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  UserCheck,
} from "lucide-react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import { getPlatformStats, listMarketplaceLaptops } from "@/lib/data/platform";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export const dynamic = "force-dynamic";

const ARENA_CARDS = [
  {
    href: "/marketplace",
    title: "Laptop Marketplace",
    badge: "Zero Fees",
    badgeVariant: "blue" as const,
    icon: Laptop,
    iconWrap: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
    description:
      "Browse admin-approved laptops from donors, alumni, and partners for semester loans or permanent donations.",
    meta: "Specs filter • AI matching",
  },
  {
    href: "/solve-bridge",
    title: "Solve Bridge",
    badge: "9 Languages",
    badgeVariant: "purple" as const,
    icon: BrainCircuit,
    iconWrap: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
    description:
      "Code unlimited programs in Python, JS, TS, Java, C, C++, Go, Rust & SQL with AI levels and live browser runner.",
    meta: "Up to +80 pts + streaks",
  },
  {
    href: "/debug-today",
    title: "Debug Today",
    badge: "Live WASM",
    badgeVariant: "blue" as const,
    icon: Bug,
    iconWrap: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400",
    description:
      "Fix unlimited buggy programs and test Python (Pyodide WASM) & JavaScript (Web Worker) live inside your browser.",
    meta: "+10 direct fix bonus",
  },
  {
    href: "/quiz-today",
    title: "Quiz Today",
    badge: "100,000+ Qs",
    badgeVariant: "amber" as const,
    icon: Trophy,
    iconWrap: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    description:
      "Sharpen skills across Hardware, Coding, Networking, Security, AI & Green Tech to earn points and climb ranks.",
    meta: "Score 60%+ to win",
  },
  {
    href: "/bio-today",
    title: "Bio Today",
    badge: "Daily Bio",
    badgeVariant: "green" as const,
    icon: Dna,
    iconWrap: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    description:
      "Daily world news on genetics, CRISPR, vaccines, neuroscience, biotech & ecology with AI notes for bio students.",
    meta: "24h auto-refresh feed",
  },
  {
    href: "/bio-debug",
    title: "Bio Debug Lab",
    badge: "Case Detective",
    badgeVariant: "green" as const,
    icon: Beaker,
    iconWrap: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
    description:
      "Spot PCR, Punnett square, food web, enzyme, pH buffer & clinical errors with built-in lab calculators.",
    meta: "C₁V₁=C₂V₂ • Molarity • BMI",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Verify Identity & Role",
    description:
      "Students upload a Student ID card (admin approved), Faculty upload a Staff ID card, and Donors join securely to list unused laptops.",
    icon: UserCheck,
    accent: "text-brand-600 dark:text-brand-400",
  },
  {
    step: "02",
    title: "Match & Encrypt Handover",
    description:
      "Request laptops that fit your coursework. Coordinate pickup privately using Web Crypto end-to-end encrypted messaging.",
    icon: Lock,
    accent: "text-cyan-600 dark:text-cyan-400",
  },
  {
    step: "03",
    title: "Learn, Earn & Return On Time",
    description:
      "Level up in Quiz, Debug, Solve Bridge & Bio arenas. Automated 2-day return reminders keep every donor protected.",
    icon: Sparkles,
    accent: "text-emerald-600 dark:text-emerald-400",
  },
];

const SECURITY_PILLARS = [
  {
    icon: ShieldCheck,
    label: "Supabase RLS",
    detail: "Row-level access policies on every table",
  },
  {
    icon: Lock,
    label: "Web Crypto E2EE",
    detail: "ECDH P-256 + AES-GCM handover chat",
  },
  {
    icon: Cpu,
    label: "AI Safety Bot",
    detail: "Real-time 18+ auto-block & admin logs",
  },
  {
    icon: Clock,
    label: "Overdue Auto-Lock",
    detail: "2-day warning + automatic due-date guard",
  },
];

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
        <div className="live-orb-b pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl dark:bg-emerald-400/20" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge
                variant="blue"
                className="mb-4 px-3 py-1 font-mono text-[11px] uppercase tracking-wider"
              >
                <Monitor className="h-3.5 w-3.5" /> Tech &amp; Life-Science Access Hub
              </Badge>
              <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Bridging the Laptop Access Gap for{" "}
                <span className="gradient-text">Every Student</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
                Free laptops from verified donors paired with live coding arenas, AI news,
                and interactive biology labs—built for every college student with zero fees,
                end-to-end encryption, and real-time safety.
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
                <Link href="/solve-bridge">
                  <Button
                    size="lg"
                    variant="outline"
                    leftIcon={<Terminal className="h-4 w-4" />}
                  >
                    Try Coding Arena
                  </Button>
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-5 text-xs font-medium text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Row-Level Security &amp; ID Checks
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-4 w-4 text-brand-600" />
                  Web Crypto E2EE Chat
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Dna className="h-4 w-4 text-emerald-500" />
                  Tech + Biology Student Ready
                </span>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card
                padding="none"
                className="relative overflow-hidden border-brand-200/80 bg-surface/95 shadow-glow dark:border-brand-800/70"
              >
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
                        <p className="mt-1">
                          Ready for verified donor &amp; faculty laptop listings.
                        </p>
                        <p className="mt-1 text-emerald-600 dark:text-emerald-400">
                          security: RLS + E2EE + AI_SAFETY [ACTIVE]
                        </p>
                      </div>
                    )}
                  </div>
                  <Link href="/marketplace" className="mt-4 block">
                    <Button
                      variant="secondary"
                      className="w-full"
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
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
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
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

      {/* Bento Hub — All Live Arenas */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="purple" className="mb-2 font-mono text-[11px] uppercase tracking-wider">
              <Sparkles className="h-3.5 w-3.5" /> Interactive Hub
            </Badge>
            <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
              One Platform. <span className="gradient-text">Every Student.</span>
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-muted">
              Whether you need a laptop, debug code, prepare for biology labs, or chase the
              leaderboard—every arena saves points straight to your profile.
            </p>
          </div>
          <Link href="/profile">
            <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
              View My Points &amp; Ranks
            </Button>
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {ARENA_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.href} href={card.href} className="group block">
                <Card
                  hoverable
                  className="flex h-full flex-col justify-between p-6 transition-all group-hover:border-brand-400"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${card.iconWrap}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <Badge variant={card.badgeVariant} className="font-mono text-[10px]">
                        {card.badge}
                      </Badge>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-foreground group-hover:text-brand-600 dark:group-hover:text-brand-400">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      {card.description}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                    <span className="font-mono text-[11px] text-muted">{card.meta}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-brand-600 dark:text-brand-400">
                      Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>

        {/* Laptop Today Spotlight Strip */}
        <Link href="/laptop-today" className="group mt-5 block">
          <Card
            hoverable
            className="flex flex-col items-start justify-between gap-4 border-brand-200/80 bg-gradient-to-r from-brand-50/80 via-surface to-cyan-50/60 p-5 sm:flex-row sm:items-center dark:border-brand-900/70 dark:from-brand-950/40 dark:via-surface dark:to-cyan-950/30"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-600 text-white">
                <Newspaper className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-foreground">Laptop Today</h3>
                  <Badge variant="blue" className="font-mono text-[10px]">
                    24h AI Feed
                  </Badge>
                </div>
                <p className="text-xs text-muted sm:text-sm">
                  Daily world laptop launches, student deals, and security updates analyzed by our AI News Bot.
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-600 dark:text-brand-400">
              Read Daily News <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          </Card>
        </Link>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <Badge variant="outline" className="mb-2 font-mono text-[11px] uppercase tracking-wider">
            Workflow
          </Badge>
          <h2 className="text-3xl font-extrabold tracking-tight text-foreground">
            How Device Bridge Works
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.step} className="relative overflow-hidden p-6">
                <span className="pointer-events-none absolute right-5 top-3 font-mono text-4xl font-black text-slate-200/80 dark:text-slate-800/80">
                  {item.step}
                </span>
                <Icon className={`h-7 w-7 ${item.accent}`} />
                <h3 className="mt-4 text-lg font-bold text-foreground">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Security Trust Strip */}
      <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/security" className="group block">
          <div className="grid gap-3 rounded-3xl border border-slate-200/80 bg-surface/90 p-5 transition-colors group-hover:border-emerald-500/60 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
            {SECURITY_PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.label} className="flex items-start gap-3 p-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-foreground">{p.label}</p>
                    <p className="text-[11px] text-muted">{p.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Link>
      </section>

      {/* Dual Action Banner */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl border border-brand-300/70 bg-gradient-to-br from-sky-600 via-cyan-600 to-emerald-600 p-8 text-white shadow-glow">
            <Badge variant="outline" className="border-white/40 bg-white/10 text-white">
              For Students
            </Badge>
            <h3 className="mt-3 text-2xl font-extrabold">Need a Laptop or Study Lab?</h3>
            <p className="mt-2 max-w-md text-sm text-white/90">
              Register with your Student ID card for admin approval, request free laptops, and
              build skills in Tech &amp; Biology arenas.
            </p>
            <Link href="/auth/student" className="mt-5 inline-block">
              <Button
                variant="secondary"
                className="bg-white text-slate-900 hover:bg-slate-100"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Open Student Portal
              </Button>
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-8 text-white shadow-lg">
            <Badge variant="outline" className="border-sky-400/40 bg-sky-500/15 text-sky-200">
              For Donors &amp; Faculty
            </Badge>
            <h3 className="mt-3 text-2xl font-extrabold">Give an Unused Laptop New Life</h3>
            <p className="mt-2 max-w-md text-sm text-slate-300">
              List devices for semester lending or permanent donation with verified student
              approvals, return countdowns, and encrypted handovers.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/auth/donor">
                <Button variant="purple" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Donor Portal
                </Button>
              </Link>
              <Link href="/auth/faculty">
                <Button
                  variant="outline"
                  className="border-slate-600 text-white hover:bg-slate-800"
                >
                  Faculty Portal
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </AppShell>
  );
}
