"use client";

import React, { useMemo, useState } from "react";
import {
  Bot,
  ExternalLink,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/utils";
import type { LaptopNewsCategory, LaptopNewsItem } from "@/lib/ai/laptop-news";

const CATEGORY_META: Record<
  LaptopNewsCategory,
  { label: string; variant: "blue" | "purple" | "green" | "amber" | "red" | "default" }
> = {
  launch: { label: "Launches", variant: "blue" },
  student_tech: { label: "Student Tech", variant: "purple" },
  sustainability: { label: "Sustainability", variant: "green" },
  price_drop: { label: "Deals & Value", variant: "amber" },
  security: { label: "Security", variant: "red" },
  general: { label: "Industry", variant: "default" },
};

export function LaptopTodayClient({
  initialItems,
  initialAnalyzer,
  initialFetchedAt,
}: {
  initialItems: LaptopNewsItem[];
  initialAnalyzer: string;
  initialFetchedAt: string | null;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<LaptopNewsItem[]>(initialItems);
  const [category, setCategory] = useState<"all" | LaptopNewsCategory>("all");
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
      const res = await fetch("/api/laptop-news?refresh=true", { cache: "no-store" });
      const data = (await res.json()) as {
        items?: LaptopNewsItem[];
        analyzer?: string;
        fetchedAt?: string | null;
        error?: string;
      };
      if (!res.ok) {
        toast({ type: "error", title: data.error ?? "Could not refresh news right now." });
        return;
      }
      setItems(data.items ?? []);
      if (data.analyzer) setAnalyzer(data.analyzer);
      setFetchedAt(data.fetchedAt ?? new Date().toISOString());
      toast({
        type: "success",
        title: "AI News Bot updated!",
        description: `Analyzed ${data.items?.length ?? 0} live laptop news stories.`,
      });
    } catch {
      toast({ type: "error", title: "Network error while fetching news." });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="computer-grid relative mb-8 overflow-hidden rounded-3xl border border-brand-200/80 bg-gradient-to-br from-brand-50/80 via-surface to-accent-50/60 p-6 sm:p-8 dark:border-brand-800/70 dark:from-brand-950/60 dark:via-surface dark:to-accent-950/40">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <Badge variant="blue" className="mb-3 font-mono text-[11px] uppercase tracking-wider">
              <Bot className="h-3.5 w-3.5" /> AI News Bot &bull;{" "}
              {analyzer === "gemini-ai-bot" ? "Gemini Live Analysis" : "Live Feed Analysis"}
            </Badge>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Laptop <span className="gradient-text">Today</span>
            </h1>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Real-world laptop launches, student tech trends, security patches, and circular
              computing news — fetched live and analyzed automatically by our AI Bot for Device
              Bridge students and donors.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Terminal className="h-3.5 w-3.5 text-brand-500" />
                refresh: daily (24h auto)
              </span>
              {fetchedAt && (
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Updated {formatDateTime(fetchedAt)}
                </span>
              )}
            </div>
          </div>

          <Button
            variant="primary"
            isLoading={refreshing}
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={handleRefresh}
          >
            Analyze Latest News
          </Button>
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
        {(Object.keys(CATEGORY_META) as LaptopNewsCategory[]).map((key) => {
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
          icon={<Newspaper className="h-6 w-6" />}
          title="No laptop news loaded yet"
          description="Click 'Analyze Latest News' above to have the AI Bot scan live global laptop news."
          action={
            <Button
              variant="primary"
              isLoading={refreshing}
              leftIcon={<RefreshCw className="h-4 w-4" />}
              onClick={handleRefresh}
            >
              Analyze Latest News
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const meta = CATEGORY_META[item.category] ?? CATEGORY_META.general;
            return (
              <Card key={item.id} hoverable className="flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    <span className="truncate font-mono text-[11px] text-muted">
                      {item.source_name}
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold leading-snug text-foreground">
                    <a
                      href={item.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {item.title}
                    </a>
                  </h2>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted">
                    {item.summary}
                  </p>

                  <div className="mt-4 rounded-xl border border-brand-200/70 bg-brand-50/60 p-3 dark:border-brand-800/60 dark:bg-brand-950/50">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      AI Bot Analysis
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
                    className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline dark:text-brand-400"
                  >
                    Read Story <ExternalLink className="h-3.5 w-3.5" />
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
