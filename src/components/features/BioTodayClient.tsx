"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Beaker,
  Brain,
  Dna,
  ExternalLink,
  FlaskConical,
  HeartPulse,
  Leaf,
  Microscope,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/utils";
import type { BioNewsCategory, BioNewsItem } from "@/lib/ai/bio-news";

const CATEGORY_META: Record<
  BioNewsCategory,
  {
    label: string;
    variant: "blue" | "purple" | "green" | "amber" | "red" | "default";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  genetics: { label: "Genetics & CRISPR", variant: "purple", icon: Dna },
  medicine: { label: "Medicine & Vaccines", variant: "red", icon: HeartPulse },
  neuroscience: { label: "Neuroscience", variant: "blue", icon: Brain },
  biotech: { label: "Biotech & Labs", variant: "amber", icon: FlaskConical },
  ecology: { label: "Ecology & Climate", variant: "green", icon: Leaf },
  general: { label: "Life Science", variant: "default", icon: Microscope },
};

export function BioTodayClient({
  initialItems,
  initialAnalyzer,
  initialFetchedAt,
}: {
  initialItems: BioNewsItem[];
  initialAnalyzer: string;
  initialFetchedAt: string | null;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<BioNewsItem[]>(initialItems);
  const [category, setCategory] = useState<"all" | BioNewsCategory>("all");
  const [analyzer, setAnalyzer] = useState(initialAnalyzer);
  const [fetchedAt, setFetchedAt] = useState<string | null>(initialFetchedAt);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    if (category === "all") return items;
    return items.filter((item) => item.category === category);
  }, [items, category]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/bio-news?refresh=true", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: BioNewsItem[];
        analyzer?: string;
        fetchedAt?: string | null;
        error?: string;
      };
      if (!res.ok) {
        toast({
          type: "error",
          title: data.error ?? "Could not refresh biology news right now.",
        });
        return;
      }
      setItems(data.items ?? []);
      if (data.analyzer) setAnalyzer(data.analyzer);
      setFetchedAt(data.fetchedAt ?? new Date().toISOString());
      toast({
        type: "success",
        title: "Bio AI News Bot updated!",
        description: `Analyzed ${data.items?.length ?? 0} live biology & medical tech stories.`,
      });
    } catch {
      toast({ type: "error", title: "Network error while fetching biology news." });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 via-surface to-brand-50/60 p-6 sm:p-8 dark:border-emerald-800/70 dark:from-emerald-950/50 dark:via-surface dark:to-brand-950/40">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Badge
              variant="green"
              className="mb-3 font-mono text-[11px] uppercase tracking-wider"
            >
              <Dna className="h-3.5 w-3.5" /> Bio AI Bot &bull;{" "}
              {analyzer === "gemini-ai-bot" ? "Gemini Live Analysis" : "Daily Science Feed"}
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Bio <span className="gradient-text">Today</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Daily breakthroughs in genetics, CRISPR, vaccine research, neuroscience,
              biotechnology, medical devices, and ecology (UN SDG 13 &amp; SDG 15) — analyzed
              for biology and life-science students.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Microscope className="h-3.5 w-3.5 text-emerald-500" />
                refresh: daily (24h auto)
              </span>
              {fetchedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-500" />
                  Updated {formatDateTime(fetchedAt)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link href="/bio-debug">
              <Button variant="secondary" leftIcon={<Beaker className="h-4 w-4" />}>
                Open Bio Debug Lab →
              </Button>
            </Link>
            <Button
              variant="primary"
              isLoading={refreshing}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={handleRefresh}
            >
              Analyze Latest Bio News
            </Button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="mb-6 flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={category === "all" ? "primary" : "outline"}
          onClick={() => setCategory("all")}
        >
          All ({items.length})
        </Button>
        {(Object.keys(CATEGORY_META) as BioNewsCategory[]).map((key) => {
          const count = items.filter((i) => i.category === key).length;
          return (
            <Button
              key={key}
              size="sm"
              variant={category === key ? "primary" : "outline"}
              onClick={() => setCategory(key)}
            >
              {CATEGORY_META[key].label} ({count})
            </Button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Dna className="h-6 w-6" />}
          title="No biology news loaded yet"
          description="Click 'Analyze Latest Bio News' above to scan live global biology and medical breakthroughs."
          action={
            <Button
              variant="primary"
              isLoading={refreshing}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={handleRefresh}
            >
              Analyze Latest Bio News
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const meta = CATEGORY_META[item.category] ?? CATEGORY_META.general;
            const Icon = meta.icon;
            return (
              <Card key={item.id} hoverable className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={meta.variant}>
                      <Icon className="h-3 w-3" /> {meta.label}
                    </Badge>
                    <span className="truncate font-mono text-[11px] text-muted">
                      {item.source_name}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold leading-snug text-foreground">
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-emerald-600 dark:hover:text-emerald-400"
                    >
                      {item.title}
                    </a>
                  </h2>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted">
                    {item.summary}
                  </p>

                  <div className="mt-4 rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3 dark:border-emerald-800/60 dark:bg-emerald-950/40">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Science Note
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-foreground/90">
                      {item.ai_analysis}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
                  <span className="text-muted">
                    {formatDateTime(item.published_at)}
                  </span>
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    Read Study <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
