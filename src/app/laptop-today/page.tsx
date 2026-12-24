import type { Metadata } from "next";
import React from "react";
import { getCurrentSessionProfile } from "@/lib/auth/session";
import {
  analyzeLaptopNewsWithAI,
  fetchOuterWorldLaptopNews,
  type LaptopNewsItem,
} from "@/lib/ai/laptop-news";
import { isGeminiConfigured, isServerSupabaseConfigured } from "@/lib/env.server";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/AppShell";
import { Footer } from "@/components/features/Footer";
import { LaptopTodayClient } from "@/components/features/LaptopTodayClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Laptop Today — AI Laptop News",
  description:
    "Live global laptop news, launches, student technology updates, security alerts, and circular computing insights analyzed automatically by our AI Bot.",
  alternates: { canonical: "/laptop-today" },
};

export default async function LaptopTodayPage() {
  const { profile, isDemoMode } = await getCurrentSessionProfile();

  let items: LaptopNewsItem[] = [];
  if (isServerSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data } = await supabase
        .from("laptop_news")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(24);
      items = (data as LaptopNewsItem[] | null) ?? [];
    }
  }

  const newestFetchedMs = items[0]?.fetched_at
    ? new Date(items[0].fetched_at).getTime()
    : 0;
  const isStale = Date.now() - newestFetchedMs > 24 * 60 * 60 * 1000;

  if (items.length === 0 || isStale) {
    const raw = await fetchOuterWorldLaptopNews(12);
    if (raw.length > 0) {
      const analyzed = await analyzeLaptopNewsWithAI(raw);
      if (isServerSupabaseConfigured()) {
        const writer =
          createSupabaseAdminClient() ?? (await createSupabaseServerClient());
        if (writer) {
          await writer
            .from("laptop_news")
            .upsert(analyzed, { onConflict: "source_url" });
        }
      }
      items = analyzed.map((item, idx) => ({
        ...item,
        id: `live-${idx}-${encodeURIComponent(item.source_url).slice(0, 24)}`,
      }));
    }
  }

  return (
    <AppShell profile={profile} isDemoMode={isDemoMode}>
      <LaptopTodayClient
        initialItems={items}
        initialAnalyzer={isGeminiConfigured() ? "gemini-ai-bot" : "policy-ai-bot"}
        initialFetchedAt={items[0]?.fetched_at ?? null}
      />
      <Footer />
    </AppShell>
  );
}
